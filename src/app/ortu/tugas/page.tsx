import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { getStudentTasks } from "@/lib/data/student";
import { PageHeader, SectionTitle } from "@/components/ui/misc";
import { TabList } from "@/components/subject";
import { TaskRow } from "@/components/student/rows";
import { ChildSwitcher, NoChild, resolveChild } from "../child";

export const metadata: Metadata = { title: "Tugas anak" };

export default async function ParentTasksPage({ searchParams }: PageProps<"/ortu/tugas">) {
  const viewer = await requireRole("ortu");
  const { children, child } = await resolveChild(viewer.id, await searchParams);
  if (!child) {
    return (
      <>
        <PageHeader title="Tugas" />
        <NoChild />
      </>
    );
  }
  const tasks = await getStudentTasks(child.id);
  const now = new Date();
  const groups = [
    { title: "Belum dikumpulkan", items: tasks.filter((t) => t.status === "belum" || t.status === "terlewat") },
    { title: "Menunggu nilai", items: tasks.filter((t) => t.status === "dikumpulkan").reverse() },
    { title: "Sudah dinilai", items: tasks.filter((t) => t.status === "dinilai").reverse() },
  ].filter((g) => g.items.length);

  return (
    <>
      <PageHeader title="Tugas" description={`Tugas ${child.full_name} di semester ini.`} />
      <ChildSwitcher kids={children} activeId={child.id} basePath="/ortu/tugas" />
      {groups.length === 0 ? (
        <p className="text-tinta-2">Belum ada tugas.</p>
      ) : (
        <div className="grid gap-8">
          {groups.map((g) => (
            <section key={g.title}>
              <SectionTitle>
                {g.title} <span className="angka font-normal text-tinta-2">({g.items.length})</span>
              </SectionTitle>
              <TabList>
                {g.items.map((t) => (
                  <TaskRow key={t.id} task={t} now={now} />
                ))}
              </TabList>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
