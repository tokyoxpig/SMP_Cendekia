import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { namesById } from "@/lib/data/queries";
import { finalizeExpiredAttempts, getQuizQuestions } from "@/lib/data/quiz";
import { BackLink, EmptyState, Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { gradeEssay } from "@/app/guru/actions";
import { formatScore } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Nilai esai per soal" };

// Penilaian esai mode "per soal" (US-19): jawaban seluruh siswa untuk satu soal
// tampil berurutan. Mode "per siswa" ada di halaman hasil satu siswa.
export default async function EssayByQuestionPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/kuis/[id]/esai">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const sp = await searchParams;
  const [quiz] = await db((tx) => tx.quizzes.findMany({ where: { id, ta_id: taId }, select: { id: true, title: true } }));
  if (!quiz) notFound();
  await finalizeExpiredAttempts();

  const essays = (await getQuizQuestions(id)).filter((q) => q.type === "esai");
  const back = <BackLink href={`/guru/kelas/${taId}/kuis/${id}/hasil`}>Hasil {quiz.title}</BackLink>;
  if (!essays.length) {
    return (
      <section className="grid gap-6">
        {back}
        <EmptyState title="Tidak ada soal esai">Semua soal kuis ini pilihan ganda dan dinilai otomatis.</EmptyState>
      </section>
    );
  }
  const current = essays.find((q) => q.id === sp.soal) ?? essays[0];
  const answers = await db((tx) =>
    tx.quiz_answers.findMany({
      where: { question_id: current.id, quiz_attempts: { quiz_id: id, submitted_at: { not: null } } },
      select: { attempt_id: true, essay_text: true, score: true, graded_at: true, quiz_attempts: { select: { student_id: true } } },
    }),
  );
  const names = await namesById(answers.map((a) => a.quiz_attempts.student_id));
  // Yang belum dinilai lebih dulu, lalu urut nama
  const rows = answers
    .filter((a) => a.essay_text?.trim())
    .map((a) => ({ ...a, name: names.get(a.quiz_attempts.student_id) ?? "Siswa" }))
    .sort((a, b) => Number(Boolean(a.graded_at)) - Number(Boolean(b.graded_at)) || a.name.localeCompare(b.name, "id"));
  const pending = rows.filter((r) => !r.graded_at).length;

  return (
    <section className="grid gap-6">
      {back}
      <div className="grid gap-1">
        <h2 className="font-display text-xl font-bold">Nilai esai per soal</h2>
        <p className="text-tinta-2">Nilai esai terakhir yang disimpan membuat nilai kuis siswa menjadi final dan masuk rekap.</p>
      </div>

      <nav aria-label="Pilih soal esai" className="flex flex-wrap gap-1.5">
        {essays.map((q, i) => (
          <Link
            key={q.id}
            href={`/guru/kelas/${taId}/kuis/${id}/esai?soal=${q.id}`}
            aria-current={q.id === current.id ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full md:min-h-9 border px-3.5 text-sm",
              q.id === current.id ? "border-biru bg-biru text-on-biru" : "border-garis-kuat bg-lembar text-tinta-2 hover:text-tinta",
            )}
          >
            Esai {i + 1}
          </Link>
        ))}
      </nav>

      <Sheet className="p-4">
        <p className="whitespace-pre-line font-medium">{current.prompt}</p>
        <p className="angka mt-1 text-sm text-tinta-2">
          {formatScore(current.points)} poin · {rows.length} jawaban · {pending} belum dinilai
        </p>
      </Sheet>

      {rows.length === 0 ? (
        <p className="text-tinta-2">Belum ada jawaban untuk soal ini.</p>
      ) : (
        <ol className="grid gap-3">
          {rows.map((a) => (
            <li key={a.attempt_id}>
              <Sheet className="grid gap-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="min-w-0 flex-1 font-medium">{a.name}</p>
                  {a.graded_at ? <StatusChip tone="sukses">Dinilai {formatScore(a.score)}</StatusChip> : <StatusChip tone="stabilo">Belum dinilai</StatusChip>}
                </div>
                <blockquote className="whitespace-pre-line rounded-kontrol border-l-4 border-garis-kuat bg-kertas px-3 py-2">{a.essay_text}</blockquote>
                <ActionForm toast
                  action={gradeEssay.bind(null, a.attempt_id, current.id)}
                  submitLabel={a.graded_at ? "Perbarui nilai" : "Simpan nilai"}
                  submitVariant={a.graded_at ? "kedua" : "utama"}
                  submitSize="sm"
                  className="flex flex-wrap items-end gap-3"
                >
                  <Field label={`Nilai (0-${formatScore(current.points)})`} htmlFor={`score-${a.attempt_id}`} className="w-36">
                    <Input
                      id={`score-${a.attempt_id}`}
                      name="score"
                      type="number"
                      min={0}
                      max={Number(current.points)}
                      step={0.5}
                      defaultValue={a.score === null ? "" : Number(a.score)}
                      required
                      className="angka"
                    />
                  </Field>
                </ActionForm>
              </Sheet>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
