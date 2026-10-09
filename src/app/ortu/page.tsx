import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/dal";
import { getStudentAttendance, getStudentGrades, getStudentTasks } from "@/lib/data/student";
import { PageHeader, SectionTitle } from "@/components/ui/misc";
import { TabList, TabRow } from "@/components/subject";
import { TaskRow } from "@/components/student/rows";
import { AttendanceSummary } from "@/components/student/attendance-summary";
import { firstName, formatScore } from "@/lib/format";
import { ChildSwitcher, NoChild, resolveChild } from "./child";

export const metadata: Metadata = { title: "Beranda Orang Tua" };

export default async function ParentHome({ searchParams }: PageProps<"/ortu">) {
  const viewer = await requireRole("ortu");
  const { children, child, kelas } = await resolveChild(viewer.id, await searchParams);

  if (!child) {
    return (
      <>
        <PageHeader title={`Assalamu'alaikum, ${firstName(viewer.fullName)}`} />
        <NoChild />
      </>
    );
  }

  const [grades, tasks, attendance] = await Promise.all([
    getStudentGrades(child.id),
    getStudentTasks(child.id),
    getStudentAttendance(child.id),
  ]);
  const now = new Date();
  const outstanding = tasks
    .filter((t) => t.status === "belum" || t.status === "terlewat")
    .sort((a, b) => a.due_at.localeCompare(b.due_at))
    .slice(0, 6);
  const q = `?anak=${child.id}`;

  return (
    <>
      <PageHeader
        title={`Assalamu'alaikum, ${firstName(viewer.fullName)}`}
        description={`Perkembangan ${child.full_name}${kelas ? `, kelas ${kelas.nama}` : ""}.`}
      />
      <ChildSwitcher kids={children} activeId={child.id} basePath="/ortu" />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle action={<Link href={`/ortu/nilai${q}`} className="text-sm font-medium text-biru hover:underline">Rincian</Link>}>
            Nilai per mapel
          </SectionTitle>
          {grades.perCourse.length === 0 ? (
            <p className="text-tinta-2">Belum ada mata pelajaran.</p>
          ) : (
            <TabList>
              {grades.perCourse.map(({ course, recap }) => (
                <TabRow
                  key={course.id}
                  color={course.subject.color}
                  asideInline
                    aside={<span className="angka font-display text-xl font-bold">{formatScore(recap?.nilai_akhir)}</span>}
                >
                  <p className="font-medium">{course.subject.nama}</p>
                  <p className="angka text-sm text-tinta-2">
                    Tugas dikumpulkan {recap?.tugas_dikumpulkan ?? 0}/{recap?.tugas_total ?? 0}
                  </p>
                </TabRow>
              ))}
            </TabList>
          )}
        </section>

        <div className="grid content-start gap-8">
          <section>
            <SectionTitle action={<Link href={`/ortu/presensi${q}`} className="text-sm font-medium text-biru hover:underline">Rincian</Link>}>
              Kehadiran
            </SectionTitle>
            <AttendanceSummary statuses={attendance.rows.map((r) => r.status)} />
          </section>

          <section>
            <SectionTitle action={<Link href={`/ortu/tugas${q}`} className="text-sm font-medium text-biru hover:underline">Semua</Link>}>
              Tugas belum dikumpulkan
            </SectionTitle>
            {outstanding.length === 0 ? (
              <p className="text-tinta-2">Semua tugas sudah dikumpulkan.</p>
            ) : (
              <TabList>
                {outstanding.map((t) => (
                  <TaskRow key={t.id} task={t} now={now} />
                ))}
              </TabList>
            )}
          </section>
        </div>
      </div>
      <p className="mt-10 text-sm text-tinta-2">
        Halaman ini hanya untuk melihat. Untuk pertanyaan tentang nilai atau kehadiran, silakan hubungi wali kelas.
      </p>
    </>
  );
}
