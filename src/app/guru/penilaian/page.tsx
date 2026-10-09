import type { Metadata } from "next";
import { ListChecks } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getTeacherQueue } from "@/lib/data/teacher";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { TabList, TabRow } from "@/components/subject";
import { StatusChip } from "@/components/ui/status-chip";

export const metadata: Metadata = { title: "Perlu dinilai" };

export default async function GradingQueuePage() {
  const viewer = await requireRole("guru");
  const { items } = await getTeacherQueue(viewer.id);
  const tasks = items.filter((i) => i.kind === "tugas");
  const quizzes = items.filter((i) => i.kind === "kuis");

  return (
    <>
      <PageHeader title="Perlu dinilai" description="Tugas yang sudah dikumpulkan dan jawaban esai yang belum diberi nilai, dari semua kelas Anda." />
      {items.length === 0 ? (
        <EmptyState icon={<ListChecks />} title="Tidak ada antrean penilaian">
          Semua pekerjaan siswa sudah dinilai.
        </EmptyState>
      ) : (
        <div className="grid gap-8">
          {[
            { label: "Tugas", list: tasks, unit: "pengumpulan" },
            { label: "Esai kuis", list: quizzes, unit: "siswa" },
          ]
            .filter((g) => g.list.length)
            .map((group) => (
              <section key={group.label}>
                <h2 className="mb-3 font-display text-lg font-bold">{group.label}</h2>
                <TabList>
                  {group.list.map((item) => (
                    <TabRow
                      key={item.id}
                      color={item.course.subject.color}
                      href={item.href}
                      aside={<StatusChip tone="stabilo">{`${item.pending} ${group.unit}`}</StatusChip>}
                    >
                      <p className="font-medium">{item.title}</p>
                      <p className="text-sm text-tinta-2">
                        {item.course.subject.nama} {item.course.class.nama}
                      </p>
                    </TabRow>
                  ))}
                </TabList>
              </section>
            ))}
        </div>
      )}
    </>
  );
}
