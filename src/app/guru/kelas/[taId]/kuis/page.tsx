import type { Metadata } from "next";
import Link from "next/link";
import { Exam } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, Sheet } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { formatDateTime } from "@/lib/format";
import type { Quiz } from "@/lib/types";

export const metadata: Metadata = { title: "Kuis" };

export default async function TeacherQuizzesPage({ params }: PageProps<"/guru/kelas/[taId]/kuis">) {
  await requireRole("guru");
  const { taId } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("quizzes")
    .select("id, title, duration_minutes, opens_at, closes_at, is_published, created_at")
    .eq("ta_id", taId)
    .order("created_at", { ascending: false });
  const quizzes = (data ?? []) as Quiz[];
  const ids = quizzes.map((q) => q.id);
  const [{ data: questions }, { data: attempts }] = ids.length
    ? await Promise.all([
        supabase.from("quiz_questions").select("quiz_id").in("quiz_id", ids),
        supabase.from("quiz_attempts").select("quiz_id, submitted_at, is_final").in("quiz_id", ids),
      ])
    : [{ data: [] as { quiz_id: string }[] }, { data: [] as { quiz_id: string; submitted_at: string | null; is_final: boolean }[] }];

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-tinta-2">{quizzes.length ? `${quizzes.length} kuis` : "Belum ada kuis"}</p>
        <ButtonLink href={`/guru/kelas/${taId}/kuis/baru`}>Buat kuis</ButtonLink>
      </div>
      {quizzes.length === 0 ? (
        <EmptyState icon={<Exam />} title="Belum ada kuis" action={<ButtonLink href={`/guru/kelas/${taId}/kuis/baru`}>Buat kuis</ButtonLink>}>
          Susun soal pilihan ganda dan esai. Pilihan ganda dinilai otomatis.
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
