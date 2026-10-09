import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardText } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { EmptyState, Sheet, Stabilo } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { describeDue, isUrgent } from "@/lib/format";
import type { Task } from "@/lib/types";

export const metadata: Metadata = { title: "Tugas" };

export default async function TeacherTasksPage({ params }: PageProps<"/guru/kelas/[taId]/tugas">) {
  await requireRole("guru");
  const { taId } = await params;
  const course = await getCourse(taId);
  const supabase = await createClient();
  const [{ data }, roster] = await Promise.all([
    supabase.from("tasks").select("id, title, due_at, is_published, allow_late").eq("ta_id", taId).order("due_at", { ascending: false }),
    getClassRoster(course.class.id),
  ]);
  const tasks = (data ?? []) as Task[];
  const { data: subs } = tasks.length
    ? await supabase.from("submissions").select("task_id, graded_at").in("task_id", tasks.map((t) => t.id))
    : { data: [] as { task_id: string; graded_at: string | null }[] };
  const now = new Date();

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-tinta-2">{tasks.length ? `${tasks.length} tugas` : "Belum ada tugas"}</p>
        <ButtonLink href={`/guru/kelas/${taId}/tugas/baru`}>Buat tugas</ButtonLink>
      </div>
      {tasks.length === 0 ? (
        <EmptyState icon={<ClipboardText />} title="Belum ada tugas" action={<ButtonLink href={`/guru/kelas/${taId}/tugas/baru`}>Buat tugas</ButtonLink>}>
          Buat tugas dengan batas waktu. Siswa bisa mengumpulkan berkas atau tautan.
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis overflow-hidden">
          {tasks.map((t) => {
            const forTask = (subs ?? []).filter((s) => s.task_id === t.id);
            const ungraded = forTask.filter((s) => !s.graded_at).length;
            const due = describeDue(t.due_at, now);
            return (
              <Link key={t.id} href={`/guru/kelas/${taId}/tugas/${t.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3.5 hover:bg-lembar-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{t.title}</span>
                  <span className="angka text-sm text-tinta-2">
                    Tenggat {isUrgent(t.due_at, now) ? <Stabilo>{due}</Stabilo> : due}
                  </span>
                </span>
                <span className="angka text-sm text-tinta-2">
                  {forTask.length}/{roster.length} mengumpulkan
                </span>
                {!t.is_published ? <StatusChip>Draf</StatusChip> : null}
                {ungraded > 0 ? <StatusChip tone="stabilo">{ungraded} belum dinilai</StatusChip> : null}
              </Link>
            );
          })}
        </Sheet>
      )}
    </section>
  );
}
