import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { formatDateTime, formatScore } from "@/lib/format";
import type { Quiz, QuizAttempt } from "@/lib/types";

export const metadata: Metadata = { title: "Hasil kuis" };

export default async function QuizResultsPage({ params }: PageProps<"/guru/kelas/[taId]/kuis/[id]/hasil">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("quizzes").select("*").eq("id", id).eq("ta_id", taId).maybeSingle();
  if (!data) notFound();
  const quiz = data as Quiz;

  // Tutup pengerjaan yang waktunya sudah habis tetapi belum terkirim (mis. siswa menutup browser)
  await supabase.rpc("close_expired_attempts", { p_quiz: id });

  const course = await getCourse(taId);
  const [roster, { data: attemptsData }] = await Promise.all([
    getClassRoster(course.class.id),
    supabase.from("quiz_attempts").select("*").eq("quiz_id", id),
  ]);
  const attempts = new Map(((attemptsData ?? []) as QuizAttempt[]).map((a) => [a.student_id, a]));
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
      <div className="grid gap-1">
        <h2 className="font-display text-xl font-bold">Hasil {quiz.title}</h2>
        <p className="angka text-tinta-2">
          {finished.length} dari {roster.length} siswa selesai
          {average !== null ? ` · rata-rata ${formatScore(average)}` : ""}
        </p>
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
          return a?.submitted_at ? (
            <Link key={student.id} href={`/guru/kelas/${taId}/kuis/${id}/hasil/${a.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-lembar-2">
              {row}
              <CaretRight aria-hidden className="size-4 text-tinta-2" />
            </Link>
          ) : (
            <div key={student.id} className="flex items-center gap-3 px-4 py-3">
              {row}
            </div>
          );
        })}
      </Sheet>
    </section>
  );
}
