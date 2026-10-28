import type { Metadata } from "next";
import { ClipboardText } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentTasks } from "@/lib/data/student";
import { EmptyState, PageHeader, SectionTitle } from "@/components/ui/misc";
import { TabList } from "@/components/subject";
import { TaskRow } from "@/components/student/rows";

export const metadata: Metadata = { title: "Tugas" };

export default async function StudentTasksPage() {
  const viewer = await requireRole("siswa");
  const tasks = await getStudentTasks(viewer.id);
  const now = new Date();

  const groups = [
    {
      title: "Harus dikumpulkan",
      items: tasks.filter((t) => t.status === "revisi" || t.status === "belum" || (t.status === "terlewat" && t.allow_late)),
    },
    { title: "Belum dibuka", items: tasks.filter((t) => t.status === "belum-dibuka") },
    { title: "Menunggu nilai", items: tasks.filter((t) => t.status === "dikumpulkan").reverse() },
    { title: "Sudah dinilai", items: tasks.filter((t) => t.status === "dinilai").reverse() },
    { title: "Terlewat", items: tasks.filter((t) => t.status === "terlewat" && !t.allow_late).reverse() },
    { title: "Dibebaskan", items: tasks.filter((t) => t.status === "dibebaskan") },
  ].filter((g) => g.items.length);

  return (
    <>
      <PageHeader title="Tugas" description="Semua tugas dari mata pelajaranmu di semester ini." />
      {tasks.length === 0 ? (
        <EmptyState icon={<ClipboardText />} title="Belum ada tugas">
          Tugas dari guru akan muncul di sini.
        </EmptyState>
      ) : (
        <div className="grid gap-8">
          {groups.map((g) => (
            <section key={g.title}>
              <SectionTitle>
                {g.title} <span className="angka font-normal text-tinta-2">({g.items.length})</span>
              </SectionTitle>
              <TabList>
                {g.items.map((t) => (
                  <TaskRow key={t.id} task={t} now={now} href={`/siswa/tugas/${t.id}`} />
                ))}
              </TabList>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
