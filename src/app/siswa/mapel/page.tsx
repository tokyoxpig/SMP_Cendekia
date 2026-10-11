import type { Metadata } from "next";
import { BookOpenText, UserCircle } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentClass } from "@/lib/data/queries";
import { courseProgress, getStudentCourses, getStudentQuizzes, getStudentTasks } from "@/lib/data/student";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { CourseCard, CourseGrid } from "@/components/course-card";
import { StatusChip } from "@/components/ui/status-chip";

export const metadata: Metadata = { title: "Mata pelajaran" };

export default async function StudentCoursesPage() {
  const viewer = await requireRole("siswa");
  const [kelas, courses, tasks, quizzes] = await Promise.all([
    getStudentClass(viewer.id),
    getStudentCourses(viewer.id),
    getStudentTasks(viewer.id),
    getStudentQuizzes(viewer.id),
  ]);

  return (
    <>
      <PageHeader title="Mata pelajaran" description={kelas ? `Kelas ${kelas.nama}` : undefined} />
      {courses.length === 0 ? (
        <EmptyState icon={<BookOpenText />} title="Belum ada mata pelajaran">
          Mata pelajaran akan muncul setelah kamu masuk kelas dan guru pengampu ditetapkan.
        </EmptyState>
      ) : (
        <CourseGrid>
          {courses.map((c) => {
            const { done, total, pendingTasks: pending } = courseProgress(c.id, tasks, quizzes);
            return (
              <CourseCard
                key={c.id}
                variant="emas"
                course={c}
                href={`/siswa/mapel/${c.id}`}
                tag={c.subject.kode}
                overlay={total ? `${Math.round((done / total) * 100)}% selesai` : "Belum ada aktivitas"}
                meta={
                  <span className="inline-flex items-center gap-1.5">
                    <UserCircle aria-hidden className="size-4 shrink-0" />
                    {c.teacherName ?? "Guru belum ditentukan"}
                  </span>
                }
                aside={pending ? <StatusChip tone="stabilo">{pending} tugas belum dikumpulkan</StatusChip> : null}
              />
            );
          })}
        </CourseGrid>
      )}
    </>
  );
}
