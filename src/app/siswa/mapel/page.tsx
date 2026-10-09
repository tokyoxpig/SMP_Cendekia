import type { Metadata } from "next";
import { BookOpenText } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentClass } from "@/lib/data/queries";
import { getStudentCourses, getStudentTasks } from "@/lib/data/student";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { TabList, TabRow } from "@/components/subject";
import { StatusChip } from "@/components/ui/status-chip";

export const metadata: Metadata = { title: "Mata pelajaran" };

export default async function StudentCoursesPage() {
  const viewer = await requireRole("siswa");
  const [kelas, courses, tasks] = await Promise.all([
    getStudentClass(viewer.id),
    getStudentCourses(viewer.id),
    getStudentTasks(viewer.id),
  ]);

  return (
    <>
      <PageHeader title="Mata pelajaran" description={kelas ? `Kelas ${kelas.nama}` : undefined} />
      {courses.length === 0 ? (
        <EmptyState icon={<BookOpenText />} title="Belum ada mata pelajaran">
          Mapel akan muncul setelah kamu masuk kelas dan guru pengampu ditetapkan.
        </EmptyState>
      ) : (
        <TabList>
          {courses.map((c) => {
            const pending = tasks.filter((t) => t.ta_id === c.id && t.status === "belum").length;
            return (
              <TabRow
                key={c.id}
                color={c.subject.color}
                href={`/siswa/mapel/${c.id}`}
                aside={pending ? <StatusChip tone="stabilo">{pending} tugas</StatusChip> : null}
              >
                <p className="font-medium">{c.subject.nama}</p>
                <p className="text-sm text-tinta-2">{c.teacherName ?? "Guru belum ditentukan"}</p>
              </TabRow>
            );
          })}
        </TabList>
      )}
    </>
  );
}
