import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { ActionForm } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { resetQuizAttempt } from "@/app/guru/actions";
import { finalizeExpiredAttempts } from "@/lib/data/quiz";
import { formatDateTime, formatScore } from "@/lib/format";
import type { Quiz, QuizAttempt } from "@/lib/types";

export const metadata: Metadata = { title: "Hasil kuis" };

// Hasil kuis per siswa (mode "per siswa"), Reset Percobaan, dan tautan ke penilaian esai per soal (US-19)
export default async function QuizResultsPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/kuis/[id]/hasil">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const sp = await searchParams;
  const [data] = await db((tx) => tx.quizzes.findMany({ where: { id, ta_id: taId } }));
  if (!data) notFound();
  const quiz = data as Quiz;

  // Finalkan pengerjaan yang waktunya sudah habis tetapi belum terkirim (mis. siswa menutup browser)
  await finalizeExpiredAttempts();

  const course = await getCourse(taId);
  const [roster, attemptsData, essayCount] = await Promise.all([
    getClassRoster(course.class.id),
    db((tx) => tx.quiz_attempts.findMany({ where: { quiz_id: id } })),
    db((tx) => tx.quiz_questions.count({ where: { quiz_id: id, type: "esai" } })),
  ]);
  const attempts = new Map((attemptsData as unknown as QuizAttempt[]).map((a) => [a.student_id, a]));
  const finished = [...attempts.values()].filter((a) => a.submitted_at);
  const finals = finished.filter((a) => a.is_final && a.total_score !== null);
  const average = finals.length ? finals.reduce((s, a) => s + Number(a.total_score), 0) / finals.length : null;

  const rank = (studentId: string) => {
    const a = attempts.get(studentId);
    if (!a) return 3;
    if (!a.submitted_at) return 2;
    return a.is_final ? 1 : 0;
  };
  const ordered = [...roster].sort((a, b) => rank(a.id) - rank(b.id) || a.full_name.localeCompare(b.full_name, "id"));

  return (
    <section className="grid gap-6">
      <BackLink href={`/guru/kelas/${taId}/kuis/${id}`}>{quiz.title}</BackLink>
      {sp.reset ? <FormMessage state={{ success: "Percobaan direset. Siswa bisa mengerjakan dari awal; reset tercatat di log." }} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="font-display text-xl font-bold">Hasil {quiz.title}</h2>
          <p className="angka text-tinta-2">
            {finished.length} dari {roster.length} siswa selesai
            {average !== null ? ` · rata-rata ${formatScore(average)}` : ""}
          </p>
        </div>
        {essayCount ? (
          <ButtonLink href={`/guru/kelas/${taId}/kuis/${id}/esai`} variant="kedua" size="sm">
            Nilai esai per soal
          </ButtonLink>
        ) : null}
      </div>
      <Sheet className="divide-y divide-garis overflow-hidden">
        {ordered.map((student) => {
          const a = attempts.get(student.id);
          const row = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{student.full_name}</span>
                {a?.submitted_at ? <span className="angka text-sm text-tinta-2">Selesai {formatDateTime(a.submitted_at)}</span> : null}
              </span>
              {!a ? (
                <StatusChip>Belum mengerjakan</StatusChip>
              ) : !a.submitted_at ? (
                <StatusChip tone="stabilo">Sedang mengerjakan</StatusChip>
              ) : a.is_final ? (
                <span className="angka font-display text-lg font-bold">{formatScore(a.total_score)}</span>
              ) : (
                <StatusChip tone="stabilo">Esai belum dinilai</StatusChip>
              )}
            </>
          );
          // Reset untuk siswa yang terputus atau bermasalah teknis (US-19)
          const reset = a ? (
            <ActionForm toast
              action={resetQuizAttempt.bind(null, taId, id, a.id)}
              submitLabel="Reset"
              submitVariant="polos"
              submitSize="sm"
              className="grid gap-1"
              confirmTitle={`Reset percobaan ${student.full_name}?`}
              confirmText="Jawaban dan nilai siswa ini dihapus, lalu ia bisa mengerjakan dari awal selama kuis masih dibuka. Reset tercatat di log."
              confirmLabel="Reset percobaan"
            />
          ) : null;
          return a?.submitted_at ? (
            <div key={student.id} className="flex items-center gap-1 pr-2 hover:bg-lembar-2">
              <Link href={`/guru/kelas/${taId}/kuis/${id}/hasil/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
                {row}
                <CaretRight aria-hidden className="size-4 text-tinta-2" />
              </Link>
              {reset}
            </div>
          ) : (
            <div key={student.id} className="flex items-center gap-3 px-4 py-3">
              {row}
              {reset}
            </div>
          );
        })}
      </Sheet>
    </section>
  );
}
