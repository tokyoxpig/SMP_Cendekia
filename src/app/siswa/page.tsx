import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ClipboardText, Exam, UserCircle } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentClass } from "@/lib/data/queries";
import {
  courseProgress,
  getStudentAttendance,
  getStudentCourses,
  getStudentGrades,
  getStudentQuizzes,
  getStudentTasks,
} from "@/lib/data/student";
import { Panel } from "@/components/ui/panel";
import { CourseCard } from "@/components/course-card";
import { StatusChip } from "@/components/ui/status-chip";
import { Timeline, buildTimeline } from "@/components/student/timeline";
import { AttendanceDonut } from "@/components/student/attendance-donut";
import { formatRelative, formatScore } from "@/lib/format";

export const metadata: Metadata = { title: "Beranda" };

function More({ href, children = "Semua" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="text-sm font-medium text-biru hover:underline">
      {children}
    </Link>
  );
}

export default async function StudentHome() {
  const viewer = await requireRole("siswa");
  const [kelas, courses, tasks, quizzes, grades, attendance] = await Promise.all([
    getStudentClass(viewer.id),
    getStudentCourses(viewer.id),
    getStudentTasks(viewer.id),
    getStudentQuizzes(viewer.id),
    getStudentGrades(viewer.id),
    getStudentAttendance(viewer.id),
  ]);
  const now = new Date();

  const todo = tasks.filter((t) => t.status === "belum" || (t.status === "terlewat" && t.allow_late));
  const openQuizzes = quizzes.filter((q) => q.status === "tersedia" || q.status === "berlangsung");
  const timeline = buildTimeline(todo, openQuizzes);
  const recent = grades.recent.slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-6">
      <h1 className="sr-only">Beranda</h1>

      {!kelas ? (
        <p className="rounded-kontrol bg-stabilo-muda px-4 py-3">
          Kamu belum terdaftar di kelas mana pun untuk semester ini. Sampaikan ke wali kelas atau Tata Usaha.
        </p>
      ) : null}

      <Panel title="Linimasa">
        {timeline.length === 0 ? (
          <p className="rounded-kontrol border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
            Tidak ada tugas atau kuis yang menunggu. Alhamdulillah, semua sudah beres.
          </p>
        ) : (
          <Timeline entries={timeline} now={now} />
        )}
      </Panel>

      {courses.length ? (
        <Panel title="Mata pelajaranmu" action={<More href="/siswa/mapel">Lihat semua</More>} flush>
          {/* Geser ke samping; padding diletakkan di daftar agar kartu bisa mentok ke tepi panel */}
          <ul className="-mt-1 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 pt-1 sm:scroll-px-6 sm:px-6 [scrollbar-width:thin]">
            {courses.map((c) => {
              const { done, total, pendingTasks } = courseProgress(c.id, tasks, quizzes);
              return (
                <li key={c.id} className="flex w-[min(78vw,260px)] shrink-0 snap-start [&>article]:w-full">
                  <CourseCard
                    course={c}
                    href={`/siswa/mapel/${c.id}`}
                    tag={c.subject.kode}
                    meta={
                      <span className="inline-flex items-center gap-1.5">
                        <UserCircle aria-hidden className="size-5 shrink-0" />
                        <span className="truncate">{c.teacherName ?? "Guru"}</span>
                      </span>
                    }
                    aside={pendingTasks ? <StatusChip tone="stabilo">{pendingTasks} tugas</StatusChip> : null}
                    progress={{ done, total }}
                  />
                </li>
              );
            })}
          </ul>
        </Panel>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Nilai terbaru" action={<More href="/siswa/nilai" />}>
          {recent.length === 0 ? (
            <p className="text-tinta-2">Belum ada nilai.</p>
          ) : (
            <ul className="divide-y divide-garis border-y border-garis">
              {recent.map((r) => {
                const Icon = r.kind === "tugas" ? ClipboardText : Exam;
                return (
                  <li key={`${r.kind}-${r.id}`}>
                    <Link
                      href={r.kind === "tugas" ? `/siswa/tugas/${r.id}` : `/siswa/kuis/${r.id}`}
                      className="group grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 py-3"
                    >
                      <span aria-hidden className="grid size-9 place-items-center rounded-kontrol border border-garis text-tinta-2">
                        <Icon className="size-5" />
                      </span>
                      <span className="grid min-w-0 leading-snug">
                        <span className="truncate text-[0.6875rem] font-bold uppercase tracking-wider text-tinta-2">
                          {r.kind === "tugas" ? "Tugas" : "Kuis"} - {r.course.subject.nama}
                        </span>
                        <span className="truncate font-semibold text-tinta group-hover:text-biru group-hover:underline">{r.title}</span>
                        <span className="text-[0.8125rem] text-tinta-2">
                          {/* Untuk kuis, `at` adalah waktu tutup kuis, bukan waktu penilaian */}
                          {r.kind === "tugas" ? `Dinilai ${formatRelative(r.at, now)}` : "Nilai kuis"}
                        </span>
                      </span>
                      <span className="angka font-display text-2xl font-bold text-tinta">{formatScore(r.score)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Kehadiran" action={<More href="/siswa/presensi" />}>
          <AttendanceDonut statuses={attendance.rows.map((r) => r.status)} />
        </Panel>
      </div>
    </div>
  );
}
