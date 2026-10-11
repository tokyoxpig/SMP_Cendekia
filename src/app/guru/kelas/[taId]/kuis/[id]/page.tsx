import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Eye } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getSectionOptions } from "@/lib/data/queries";
import { BackLink, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { deleteQuestion, deleteQuiz, setQuizPublished, addQuestion } from "@/app/guru/actions";
import { formatScore } from "@/lib/format";
import { QuestionForm } from "../question-form";
import { QuizSettings } from "../quiz-settings";
import type { Quiz, QuizQuestion, QuizReviewMode } from "@/lib/types";

export const metadata: Metadata = { title: "Susun kuis" };

const LETTERS = ["A", "B", "C", "D", "E", "F"];

const REVIEW_LABEL: Record<QuizReviewMode, string> = {
  nilai: "Siswa hanya melihat nilai",
  setelah_tutup: "Pembahasan dibuka setelah kuis ditutup",
  langsung: "Pembahasan langsung setelah dikirim",
};

export default async function QuizBuilderPage({ params }: PageProps<"/guru/kelas/[taId]/kuis/[id]">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("quizzes").select("*").eq("id", id).eq("ta_id", taId).maybeSingle();
  if (!data) notFound();
  const quiz = data as Quiz;
  const [{ data: qs }, { count: attemptCount }, sections] = await Promise.all([
    supabase.from("quiz_questions").select("*").eq("quiz_id", id).order("position").order("created_at"),
    supabase.from("quiz_attempts").select("id", { count: "exact", head: true }).eq("quiz_id", id),
    getSectionOptions(taId),
  ]);
  const questions = (qs ?? []) as QuizQuestion[];
  const locked = Boolean(attemptCount);
  const totalPoints = questions.reduce((sum, q) => sum + Number(q.points), 0);
  const essayCount = questions.filter((q) => q.type === "esai").length;

  return (
    <section className="grid gap-6">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Beranda kelas</BackLink>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="flex flex-wrap items-center gap-2 font-display text-xl font-bold">
            {quiz.title}
            {quiz.is_published ? <StatusChip tone="sukses">Terbit</StatusChip> : <StatusChip>Draf</StatusChip>}
          </h2>
          <p className="angka text-tinta-2">
            {questions.length} soal · total {formatScore(totalPoints)} poin · {quiz.duration_minutes} menit
            {essayCount ? ` · ${essayCount} esai dinilai manual` : ""}
          </p>
          <p className="text-sm text-tinta-2">
            {[
              quiz.shuffle_questions ? "Soal diacak" : null,
              quiz.shuffle_options ? "Pilihan diacak" : null,
              REVIEW_LABEL[quiz.review_mode],
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {questions.length ? (
            <ButtonLink href={`/guru/kelas/${taId}/kuis/${id}/pratinjau`} variant="kedua">
              <Eye aria-hidden /> Pratinjau
            </ButtonLink>
          ) : null}
          <ButtonLink href={`/guru/kelas/${taId}/kuis/${id}/hasil`} variant="kedua">
            Lihat hasil{attemptCount ? ` (${attemptCount})` : ""}
          </ButtonLink>
          <ActionForm
            action={setQuizPublished.bind(null, id, !quiz.is_published)}
            submitLabel={quiz.is_published ? "Sembunyikan" : "Terbitkan ke siswa"}
            submitVariant={quiz.is_published ? "kedua" : "utama"}
            className="grid gap-2"
            confirmText={quiz.is_published ? undefined : "Terbitkan kuis? Siswa bisa langsung mengerjakan sesuai jadwal."}
          />
        </div>
      </div>

      {locked ? (
        <p className="rounded-kontrol bg-stabilo-muda px-4 py-3 text-sm">
          Sudah ada siswa yang mengerjakan, jadi soal tidak bisa ditambah atau dihapus lagi agar penilaian tetap adil.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-3">
          <SectionTitle>Soal</SectionTitle>
          {questions.length === 0 ? (
            <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
              Belum ada soal. Tambahkan lewat formulir di samping.
            </p>
          ) : (
            <ol className="grid gap-3">
              {questions.map((q, index) => (
                <li key={q.id}>
                  <Sheet className="p-4">
                    <div className="flex items-start gap-3">
                      <span className="angka mt-0.5 font-display font-bold text-tinta-2">{index + 1}.</span>
                      <div className="min-w-0 flex-1">
                        <p className="whitespace-pre-line">{q.prompt}</p>
                        {q.type === "pg" && q.options ? (
                          <ul className="mt-2 grid gap-1">
                            {q.options.map((opt, i) => (
                              <li
                                key={i}
                                className={
                                  i === q.correct_index
                                    ? "flex items-center gap-2 rounded-md bg-sukses-muda px-2 py-1 text-sukses"
                                    : "flex items-center gap-2 px-2 py-1 text-tinta-2"
                                }
                              >
                                <span className="w-4 font-semibold">{LETTERS[i]}</span>
                                <span className="flex-1">{opt}</span>
                                {i === q.correct_index ? <Check aria-label="Kunci jawaban" className="size-4" weight="bold" /> : null}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-tinta-2">Esai, dinilai manual.</p>
                        )}
                      </div>
                      <span className="angka shrink-0 text-sm text-tinta-2">{formatScore(q.points)} poin</span>
                    </div>
                    {!locked ? (
                      <div className="mt-2 flex justify-end">
                        <ActionForm
                          action={deleteQuestion.bind(null, id, q.id)}
                          submitLabel="Hapus soal"
                          submitVariant="polos"
                          submitSize="sm"
                          hideMessage
                          confirmText="Hapus soal ini?"
                        />
                      </div>
                    ) : null}
                  </Sheet>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="grid content-start gap-6">
          {!locked ? (
            <Sheet className="p-5">
              <SectionTitle>Tambah soal</SectionTitle>
              <QuestionForm action={addQuestion.bind(null, id)} />
            </Sheet>
          ) : null}
          <Sheet className="p-5">
            <SectionTitle>Pengaturan</SectionTitle>
            <QuizSettings taId={taId} quiz={quiz} sections={sections} />
          </Sheet>
          {!locked ? (
            <ActionForm
              action={deleteQuiz.bind(null, taId, id)}
              submitLabel="Hapus kuis"
              submitVariant="bahaya"
              submitSize="sm"
              confirmText={`Hapus kuis "${quiz.title}" beserta semua soalnya?`}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
