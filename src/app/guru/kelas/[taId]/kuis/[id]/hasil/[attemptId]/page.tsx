import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, X } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { namesById } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { gradeEssay } from "@/app/guru/actions";
import { formatScore } from "@/lib/format";
import type { QuizAttempt, QuizQuestion } from "@/lib/types";

export const metadata: Metadata = { title: "Jawaban siswa" };

const LETTERS = ["A", "B", "C", "D", "E", "F"];

type Answer = { question_id: string; choice_index: number | null; essay_text: string | null; is_correct: boolean | null; score: number | null; graded_at: string | null };

export default async function AttemptPage({ params }: PageProps<"/guru/kelas/[taId]/kuis/[id]/hasil/[attemptId]">) {
  await requireRole("guru");
  const { taId, id, attemptId } = await params;
  const [data] = await db((tx) => tx.quiz_attempts.findMany({ where: { id: attemptId, quiz_id: id } }));
  if (!data) notFound();
  const attempt = data as unknown as QuizAttempt;
  const [[qs, ans], names] = await Promise.all([
    db((tx) =>
      Promise.all([
        tx.quiz_questions.findMany({ where: { quiz_id: id }, orderBy: [{ position: "asc" }, { created_at: "asc" }] }),
        tx.quiz_answers.findMany({
          where: { attempt_id: attemptId },
          select: { question_id: true, choice_index: true, essay_text: true, is_correct: true, score: true, graded_at: true },
        }),
      ]),
    ),
    namesById([attempt.student_id]),
  ]);
  const questions = qs as unknown as QuizQuestion[];
  const answers = new Map((ans as Answer[]).map((a) => [a.question_id, a]));

  return (
    <section className="grid gap-6">
      <BackLink href={`/guru/kelas/${taId}/kuis/${id}/hasil`}>Hasil kuis</BackLink>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 flex-1 font-display text-xl font-bold">{names.get(attempt.student_id) ?? "Siswa"}</h2>
        {attempt.is_final ? (
          <span className="angka font-display text-2xl font-extrabold">{formatScore(attempt.total_score)}</span>
        ) : (
          <StatusChip tone="stabilo">Menunggu penilaian esai</StatusChip>
        )}
      </div>

      <ol className="grid gap-3">
        {questions.map((q, index) => {
          const a = answers.get(q.id);
          return (
            <li key={q.id}>
              <Sheet className="p-4">
                <div className="flex items-start gap-3">
                  <span className="angka font-display font-bold text-tinta-2">{index + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line">{q.prompt}</p>
                    {q.type === "pg" ? (
                      <div className="mt-2 grid gap-1 text-sm">
                        {a?.choice_index === null || a?.choice_index === undefined ? (
                          <p className="text-tinta-2">Tidak dijawab.</p>
                        ) : (
                          <p className={a.is_correct ? "flex items-center gap-1.5 text-sukses" : "flex items-center gap-1.5 text-merah"}>
                            {a.is_correct ? <Check aria-hidden className="size-4" weight="bold" /> : <X aria-hidden className="size-4" weight="bold" />}
                            Menjawab {LETTERS[a.choice_index]}. {q.options?.[a.choice_index]}
                          </p>
                        )}
                        {!a?.is_correct && q.correct_index !== null ? (
                          <p className="text-tinta-2">
                            Kunci: {LETTERS[q.correct_index]}. {q.options?.[q.correct_index]}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <div className="mt-3 grid gap-3">
                        <blockquote className="whitespace-pre-line rounded-kontrol border-l-4 border-garis-kuat bg-kertas px-3 py-2">
                          {a?.essay_text?.trim() ? a.essay_text : <span className="text-tinta-2">Tidak dijawab.</span>}
                        </blockquote>
                        {a?.essay_text?.trim() ? (
                          <ActionForm
                            action={gradeEssay.bind(null, attemptId, q.id)}
                            submitLabel={a.graded_at ? "Perbarui nilai" : "Simpan nilai"}
                            submitVariant={a.graded_at ? "kedua" : "utama"}
                            submitSize="sm"
                            className="flex flex-wrap items-end gap-3"
                          >
                            <Field label={`Nilai (0-${formatScore(q.points)})`} htmlFor={`score-${q.id}`} className="w-36">
                              <Input
                                id={`score-${q.id}`}
                                name="score"
                                type="number"
                                min={0}
                                max={q.points}
                                step={0.5}
                                defaultValue={a.score ?? ""}
                                required
                                className="angka"
                              />
                            </Field>
                          </ActionForm>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <span className="angka shrink-0 text-sm text-tinta-2">
                    {a?.graded_at ? `${formatScore(a.score)}/` : ""}
                    {formatScore(q.points)} poin
                  </span>
                </div>
              </Sheet>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
