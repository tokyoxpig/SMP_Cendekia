import type { Metadata } from "next";
import { Exam } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { notFound, redirect } from "next/navigation";
import { Check, X } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getStudentQuizzes, quizReviewState } from "@/lib/data/student";
import { Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { formatScore } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Pembahasan kuis" };

type ReviewQuestion = {
  id: string;
  type: "pg" | "esai";
  prompt: string;
  options: string[] | null;
  correct_index: number | null;
  points: number;
  choice_index: number | null;
  essay_text: string | null;
  score: number | null;
  graded: boolean;
};
type Review = { title: string; total_score: number | null; is_final: boolean; questions: ReviewQuestion[] };

const LETTERS = ["a", "b", "c", "d", "e", "f"];

export default async function QuizReviewPage({ params }: PageProps<"/siswa/kuis/[id]/pembahasan">) {
  const viewer = await requireRole("siswa");
  const { id } = await params;
  const quiz = (await getStudentQuizzes(viewer.id)).find((q) => q.id === id);
  if (!quiz) notFound();
  if (quizReviewState(quiz) !== "terbuka") redirect(`/siswa/kuis/${id}`);

  const supabase = await createClient();
  const { data: attempt } = await supabase
    .from("quiz_attempts")
    .select("id")
    .eq("quiz_id", id)
    .eq("student_id", viewer.id)
    .maybeSingle();
  if (!attempt) redirect(`/siswa/kuis/${id}`);
  const { data, error } = await supabase.rpc("get_quiz_review", { p_attempt: attempt.id });
  if (error || !data) redirect(`/siswa/kuis/${id}`);
  const review = data as Review;

  return (
    <div className="grid gap-6">
      <PageTitle
        icon={<Exam aria-hidden weight="fill" />}
        title={`Pembahasan: ${review.title}`}
        crumbs={[
          { href: `/siswa/mapel/${quiz.ta_id}`, label: quiz.course.subject.nama },
          { href: `/siswa/kuis/${id}`, label: quiz.title },
          { label: "Pembahasan" },
        ]}
        actions={
        <p className="grid text-right">
          <span className="text-sm text-tinta-2">{review.is_final ? "Nilaimu" : "Menunggu nilai esai"}</span>
          {review.is_final ? <span className="angka font-display text-3xl font-extrabold">{formatScore(review.total_score)}</span> : null}
        </p>
        }
      />

      <ol className="grid gap-3">
        {review.questions.map((q, index) => {
          const answered = q.type === "pg" ? q.choice_index !== null : Boolean(q.essay_text?.trim());
          const correct = q.type === "pg" && q.choice_index === q.correct_index;
          return (
            <li key={q.id}>
              <Sheet className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="angka mt-0.5 font-display font-bold text-tinta-2">{index + 1}.</span>
                  <div className="grid min-w-0 flex-1 gap-3">
                    <p className="whitespace-pre-line">{q.prompt}</p>

                    {q.type === "pg" && q.options ? (
                      <ul className="grid gap-1">
                        {q.options.map((opt, i) => {
                          const isKey = i === q.correct_index;
                          const isMine = i === q.choice_index;
                          return (
                            <li
                              key={i}
                              className={cn(
                                "flex items-center gap-2 rounded-md px-2 py-1.5",
                                isKey ? "bg-sukses-muda text-sukses" : isMine ? "bg-merah-muda text-merah" : "text-tinta-2",
                              )}
                            >
                              <span className="w-4 font-semibold">{LETTERS[i]}</span>
                              <span className="flex-1">{opt}</span>
                              {isMine ? <span className="text-xs font-medium">Jawabanmu</span> : null}
                              {isKey ? <Check aria-label="Kunci jawaban" className="size-4" weight="bold" /> : null}
                              {isMine && !isKey ? <X aria-label="Salah" className="size-4" weight="bold" /> : null}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="grid gap-1">
                        <p className="text-sm text-tinta-2">Jawabanmu</p>
                        <p className="whitespace-pre-line rounded-md bg-lembar-2 px-3 py-2">
                          {answered ? q.essay_text : <span className="text-tinta-2">Tidak dijawab</span>}
                        </p>
                      </div>
                    )}
                  </div>

                  <span className="grid shrink-0 justify-items-end gap-1 text-sm">
                    {q.type === "esai" && !q.graded ? (
                      <StatusChip>Belum dinilai</StatusChip>
                    ) : (
                      <span className="angka font-semibold">
                        {formatScore(q.score ?? 0)}/{formatScore(q.points)}
                      </span>
                    )}
                    {q.type === "pg" ? (
                      <span className={correct ? "text-sukses" : "text-merah"}>{!answered ? "Tidak dijawab" : correct ? "Benar" : "Salah"}</span>
                    ) : null}
                  </span>
                </div>
              </Sheet>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
