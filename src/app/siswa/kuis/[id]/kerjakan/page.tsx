import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { QuizRunner, type PaperQuestion } from "@/components/quiz/quiz-runner";

export const metadata: Metadata = { title: "Mengerjakan kuis" };

type Paper = {
  attempt_id: string;
  quiz_id: string;
  title: string;
  description: string | null;
  deadline_at: string;
  submitted_at: string | null;
  server_now: string;
  questions: PaperQuestion[];
};

export default async function TakeQuizPage({ params }: PageProps<"/siswa/kuis/[id]/kerjakan">) {
  const viewer = await requireRole("siswa");
  const { id } = await params;
  const [attempt] = await db((tx) => tx.quiz_attempts.findMany({ where: { quiz_id: id, student_id: viewer.id }, select: { id: true } }));
  if (!attempt) redirect(`/siswa/kuis/${id}`);

  // Lembar soal dari RPC: tanpa kunci jawaban, dan otomatis ditutup bila waktu habis
  let paper: Paper | null = null;
  try {
    const [row] = await db((tx) => tx.$queryRaw<{ p: Paper }[]>`select public.get_quiz_paper(${attempt.id}::uuid) as p`);
    paper = row?.p ?? null;
  } catch {
    paper = null;
  }
  if (!paper || paper.submitted_at) redirect(`/siswa/kuis/${id}`);

  return (
    <QuizRunner
      quizId={id}
      attemptId={paper.attempt_id}
      title={paper.title}
      deadlineAt={paper.deadline_at}
      serverNow={paper.server_now}
      questions={paper.questions}
    />
  );
}
