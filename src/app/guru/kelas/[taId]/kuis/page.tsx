import type { Metadata } from "next";
import Link from "next/link";
import { Exam } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { EmptyState, Sheet } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { formatDateTime } from "@/lib/format";
import type { Quiz } from "@/lib/types";

export const metadata: Metadata = { title: "Kuis" };

export default async function TeacherQuizzesPage({ params }: PageProps<"/guru/kelas/[taId]/kuis">) {
  await requireRole("guru");
  const { taId } = await params;
  const { list, questions, attempts } = await db(async (tx) => {
    const list = await tx.quizzes.findMany({
      where: { ta_id: taId },
      select: { id: true, title: true, duration_minutes: true, opens_at: true, closes_at: true, is_published: true, created_at: true },
      orderBy: { created_at: "desc" },
    });
    const ids = list.map((q) => q.id);
    const [questions, attempts] = await Promise.all([
      tx.quiz_questions.findMany({ where: { quiz_id: { in: ids } }, select: { quiz_id: true } }),
      tx.quiz_attempts.findMany({ where: { quiz_id: { in: ids } }, select: { quiz_id: true, submitted_at: true, is_final: true } }),
    ]);
    return { list, questions, attempts };
  });
  const quizzes = list as Quiz[];

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-tinta-2">{quizzes.length ? `${quizzes.length} kuis` : "Belum ada kuis"}</p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/guru/kelas/${taId}/kuis/impor`} variant="kedua">Impor soal</ButtonLink>
          <ButtonLink href={`/guru/kelas/${taId}/kuis/baru`}>Buat kuis</ButtonLink>
        </div>
      </div>
      {quizzes.length === 0 ? (
        <EmptyState icon={<Exam />} title="Belum ada kuis" action={<ButtonLink href={`/guru/kelas/${taId}/kuis/baru`}>Buat kuis</ButtonLink>}>
          Susun soal pilihan ganda dan esai. Pilihan ganda dinilai otomatis. Soal yang sudah diketik di Word bisa
          dimuat sekaligus lewat Impor soal.
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis overflow-hidden">
          {quizzes.map((q) => {
            const nQuestions = (questions ?? []).filter((x) => x.quiz_id === q.id).length;
            const qa = (attempts ?? []).filter((a) => a.quiz_id === q.id && a.submitted_at);
            const pending = qa.filter((a) => !a.is_final).length;
            return (
              <Link key={q.id} href={`/guru/kelas/${taId}/kuis/${q.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3.5 hover:bg-lembar-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{q.title}</span>
                  <span className="angka text-sm text-tinta-2">
                    {nQuestions} soal · {q.duration_minutes} menit
                    {q.closes_at ? ` · tutup ${formatDateTime(q.closes_at)}` : ""}
                  </span>
                </span>
                <span className="angka text-sm text-tinta-2">{qa.length} selesai</span>
                {q.is_published ? <StatusChip tone="sukses">Terbit</StatusChip> : <StatusChip>Draf</StatusChip>}
                {pending > 0 ? <StatusChip tone="stabilo">{pending} esai belum dinilai</StatusChip> : null}
              </Link>
            );
          })}
        </Sheet>
      )}
    </section>
  );
}
