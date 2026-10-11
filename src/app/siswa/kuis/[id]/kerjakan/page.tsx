import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  const { data: attempt } = await supabase
    .from("quiz_attempts")
    .select("id")
    .eq("quiz_id", id)
    .eq("student_id", viewer.id)
    .maybeSingle();
  if (!attempt) redirect(`/siswa/kuis/${id}`);

  // Lembar soal dari RPC: tanpa kunci jawaban, dan otomatis ditutup bila waktu habis
  const { data, error } = await supabase.rpc("get_quiz_paper", { p_attempt: attempt.id });
  const paper = data as Paper | null;
  if (error || !paper || paper.submitted_at) redirect(`/siswa/kuis/${id}`);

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
