import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/dal";
import { getStudentClass } from "@/lib/data/queries";
import { getStudentAttendance, getStudentGrades, getStudentQuizzes, getStudentTasks } from "@/lib/data/student";
import { PageHeader, SectionTitle } from "@/components/ui/misc";
import { TabList, TabRow } from "@/components/subject";
import { QuizRow, TaskRow } from "@/components/student/rows";
import { AttendanceSummary } from "@/components/student/attendance-summary";
import { firstName, formatLongDate, formatScore } from "@/lib/format";

export const metadata: Metadata = { title: "Beranda" };

function More({ href }: { href: string }) {
  return (
    <Link href={href} className="text-sm font-medium text-biru hover:underline">
      Semua
    </Link>
  );
}

export default async function StudentHome() {
  const viewer = await requireRole("siswa");
  const [kelas, tasks, quizzes, grades, attendance] = await Promise.all([
    getStudentClass(viewer.id),
    getStudentTasks(viewer.id),
    getStudentQuizzes(viewer.id),
    getStudentGrades(viewer.id),
    getStudentAttendance(viewer.id),
  ]);
  const now = new Date();

  const todo = tasks
    .filter((t) => t.status === "belum" || (t.status === "terlewat" && t.allow_late))
    .sort((a, b) => a.due_at.localeCompare(b.due_at))
    .slice(0, 5);
  const openQuizzes = quizzes.filter((q) => q.status === "tersedia" || q.status === "berlangsung");
  const recent = grades.recent.slice(0, 4);

  return (
    <>
      <PageHeader
        title={`Assalamu'alaikum, ${firstName(viewer.fullName)}`}
        description={`${formatLongDate(now)}${kelas ? ` · Kelas ${kelas.nama}` : ""}`}
      />

      {!kelas ? (
        <p className="mb-8 rounded-kontrol bg-stabilo-muda px-4 py-3">
          Kamu belum terdaftar di kelas mana pun untuk semester ini. Sampaikan ke wali kelas atau Tata Usaha.
        </p>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-8">
          <section>
            <SectionTitle action={<More href="/siswa/tugas" />}>Tugas yang harus dikumpulkan</SectionTitle>
            {todo.length === 0 ? (
              <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-6 text-tinta-2">
                Tidak ada tugas yang menunggu. Alhamdulillah, semua sudah dikumpulkan.
              </p>
            ) : (
              <TabList>
                {todo.map((t) => (
                  <TaskRow key={t.id} task={t} now={now} href={`/siswa/tugas/${t.id}`} />
                ))}
              </TabList>
            )}
          </section>

          {openQuizzes.length > 0 ? (
            <section>
              <SectionTitle>Kuis yang bisa dikerjakan</SectionTitle>
              <TabList>
                {openQuizzes.map((q) => (
                  <QuizRow key={q.id} quiz={q} href={`/siswa/kuis/${q.id}`} />
                ))}
              </TabList>
            </section>
          ) : null}
        </div>

        <div className="grid content-start gap-8">
          <section>
            <SectionTitle action={<More href="/siswa/nilai" />}>Nilai terbaru</SectionTitle>
            {recent.length === 0 ? (
              <p className="text-tinta-2">Belum ada nilai.</p>
            ) : (
              <TabList>
                {recent.map((r) => (
                  <TabRow
                    key={`${r.kind}-${r.id}`}
                    color={r.course.subject.color}
                    href={r.kind === "tugas" ? `/siswa/tugas/${r.id}` : `/siswa/kuis/${r.id}`}
                    asideInline
                    aside={<span className="angka font-display text-xl font-bold">{formatScore(r.score)}</span>}
                  >
                    <p className="font-medium">{r.title}</p>
                    <p className="text-sm text-tinta-2">
                      {r.kind === "tugas" ? "Tugas" : "Kuis"} {r.course.subject.nama}
                    </p>
                  </TabRow>
                ))}
              </TabList>
            )}
          </section>

          <section>
            <SectionTitle action={<More href="/siswa/presensi" />}>Kehadiran</SectionTitle>
            <AttendanceSummary statuses={attendance.rows.map((r) => r.status)} />
          </section>
        </div>
      </div>
    </>
  );
}
