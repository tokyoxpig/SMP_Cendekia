import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { QuizRunner, type PaperQuestion } from "@/components/quiz/quiz-runner";
import type { Quiz, QuizQuestion } from "@/lib/types";

export const metadata: Metadata = { title: "Pratinjau kuis" };

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Lembar soal seperti yang diterima siswa (tanpa kunci), dengan pengacakan
// bila diaktifkan agar guru bisa melihat efeknya
function buildPaper(quiz: Quiz, questions: QuizQuestion[]) {
  const ordered = quiz.shuffle_questions ? shuffled(questions) : questions;
  const paper: PaperQuestion[] = ordered.map((q) => ({
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    options: q.options,
    option_order: quiz.shuffle_options && q.options ? shuffled(q.options.map((_, i) => i)) : null,
    points: Number(q.points),
    choice_index: null,
    essay_text: null,
  }));
  const now = new Date();
  const deadline = new Date(now.getTime() + quiz.duration_minutes * 60_000);
  return { paper, now: now.toISOString(), deadline: deadline.toISOString() };
}

export default async function QuizPreviewPage({ params }: PageProps<"/guru/kelas/[taId]/kuis/[id]/pratinjau">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const [data] = await db((tx) => tx.quizzes.findMany({ where: { id, ta_id: taId } }));
  if (!data) notFound();
  const quiz = data as Quiz;
  const questions = (await db((tx) => tx.quiz_questions.findMany({ where: { quiz_id: id }, orderBy: [{ position: "asc" }, { created_at: "asc" }] }))) as unknown as QuizQuestion[];
  const backHref = `/guru/kelas/${taId}/kuis/${id}`;

  if (questions.length === 0) {
    return (
      <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
        Belum ada soal untuk dipratinjau.
      </p>
    );
  }

  const { paper, now, deadline } = buildPaper(quiz, questions);
  return (
    <QuizRunner
      quizId={id}
      attemptId={`pratinjau-${id}`}
      title={quiz.title}
      deadlineAt={deadline}
      serverNow={now}
      questions={paper}
      preview={{ backHref, keys: Object.fromEntries(questions.map((q) => [q.id, q.correct_index])) }}
    />
  );
}
