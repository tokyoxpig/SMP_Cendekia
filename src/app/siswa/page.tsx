import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { BookBookmark, BookOpenText, CalendarCheck, ChartLineUp, CheckSquare, ClipboardText, Exam, Gauge, UploadSimple, UserCircle } from "@phosphor-icons/react/dist/ssr";
import { getMyActivity, type ActivityKind } from "@/lib/data/activity";
import { MonthCalendar, type DayEvent } from "@/components/emas/month-calendar";
import { PageTitle } from "@/components/emas/page-title";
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
import { QuizRow, TaskRow } from "@/components/student/rows";
import { AttendanceDonut } from "@/components/student/attendance-donut";
import { formatRelative, formatScore, formatTime, wibDay } from "@/lib/format";

export const metadata: Metadata = { title: "Beranda" };

function More({ href, children = "Semua" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-sm font-medium text-biru hover:underline md:min-h-0">
      {children}
    </Link>
  );
}

// Aktivitas terakhir: yang dilakukan siswa sendiri (dari log aktivitas)
const ACTIVITY: Record<ActivityKind, { verb: string; Icon: typeof Exam; href: (ref: string | null) => string }> = {
  buka_mapel: { verb: "Membuka mata pelajaran", Icon: BookBookmark, href: (r) => `/siswa/mapel/${r}` },
  buka_materi: { verb: "Membuka materi", Icon: BookOpenText, href: (r) => `/siswa/materi/${r}` },
  buka_tugas: { verb: "Membuka tugas", Icon: ClipboardText, href: (r) => `/siswa/tugas/${r}` },
  buka_kuis: { verb: "Membuka kuis", Icon: Exam, href: (r) => `/siswa/kuis/${r}` },
  buka_nilai: { verb: "Membuka halaman Nilai", Icon: ChartLineUp, href: () => "/siswa/nilai" },
  buka_presensi: { verb: "Membuka halaman Presensi", Icon: CalendarCheck, href: () => "/siswa/presensi" },
  kirim_tugas: { verb: "Mengirim tugas", Icon: UploadSimple, href: (r) => `/siswa/tugas/${r}` },
  kerjakan_kuis: { verb: "Mengerjakan kuis", Icon: CheckSquare, href: (r) => `/siswa/kuis/${r}` },
};

export default async function StudentHome({ searchParams }: PageProps<"/siswa">) {
  const viewer = await requireRole("siswa");
  const sp = await searchParams;
  const [kelas, courses, tasks, quizzes, grades, attendance, activity] = await Promise.all([
    getStudentClass(viewer.id),
    getStudentCourses(viewer.id),
    getStudentTasks(viewer.id),
    getStudentQuizzes(viewer.id),
    getStudentGrades(viewer.id),
    getStudentAttendance(viewer.id),
    getMyActivity(8),
  ]);
  const now = new Date();

  // Blok wajib dashboard siswa (US-26): tenggat 7 hari ke depan, tugas belum
  // dikumpulkan, dan kuis yang sedang dibuka. Nilai tersembunyi tidak pernah tampil.
  const todo = tasks.filter((t) => t.status === "revisi" || t.status === "belum" || (t.status === "terlewat" && t.allow_late));
  const openQuizzes = quizzes.filter((q) => q.status === "tersedia" || q.status === "berlangsung");
  const weekAhead = now.getTime() + 7 * 24 * 3600_000;
  const within7 = (at: string | null) => at !== null && new Date(at).getTime() >= now.getTime() && new Date(at).getTime() <= weekAhead;
  const timeline = buildTimeline(
    todo.filter((t) => within7(t.due_at)),
    openQuizzes.filter((q) => within7(q.closes_at)),
  );
  const recent = grades.recent.slice(0, 3);

  // Kalender: tenggat tugas dan waktu tutup kuis pada bulan yang dipilih (WIB)
  const todayKey = wibDay(now);
  const [year, month] = (typeof sp.bulan === "string" && /^\d{4}-\d{2}$/.test(sp.bulan) ? sp.bulan : todayKey.slice(0, 7)).split("-").map(Number);
  const monthKey = `${year}-${String(month).padStart(2, "0")}`;
  const selectedDay = typeof sp.tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal) ? sp.tanggal : null;
  const events: Record<string, DayEvent[]> = {};
  const addEvent = (e: DayEvent, at: string) => {
    const key = wibDay(new Date(at));
    if (key.startsWith(monthKey)) (events[key] ??= []).push(e);
  };
  // Yang sudah dikumpulkan / dikerjakan tidak ditandai lagi
  for (const t of tasks)
    if (!t.submission && !t.exempt) addEvent({ key: `t-${t.id}`, kind: "tugas", title: t.title, time: formatTime(t.due_at), course: t.course.subject.nama, href: `/siswa/tugas/${t.id}` }, t.due_at);
  for (const q of quizzes)
    if (q.closes_at && !q.submittedAt) addEvent({ key: `k-${q.id}`, kind: "kuis", title: q.title, time: formatTime(q.closes_at), course: q.course.subject.nama, href: `/siswa/kuis/${q.id}` }, q.closes_at);
  const href = (next: Record<string, string | null>) => {
    const cur: Record<string, string | null> = { bulan: typeof sp.bulan === "string" ? sp.bulan : null, tanggal: selectedDay, ...next };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(cur)) if (v) params.set(k, v);
    const q = params.toString();
    return `/siswa${q ? `?${q}` : ""}`;
  };
  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    return href({ bulan: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, tanggal: null });
  };

  const subjectOf = new Map(courses.map((c) => [c.id, c.subject.nama]));

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageTitle icon={<Gauge aria-hidden weight="fill" />} title="Beranda" />

      {!kelas ? (
        <p className="rounded-kontrol bg-stabilo-muda px-4 py-3">
          Kamu belum terdaftar di kelas mana pun untuk semester ini. Sampaikan ke wali kelas atau Tata Usaha.
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid min-w-0 gap-6">
          <Panel title="Tenggat 7 hari ke depan">
            {timeline.length === 0 ? (
              <p className="rounded-kontrol border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
                Tidak ada tenggat dalam 7 hari ke depan.
              </p>
            ) : (
              <Timeline entries={timeline} now={now} />
            )}
          </Panel>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel title={`Tugas belum dikumpulkan (${todo.length})`} action={<More href="/siswa/tugas" />} flush>
              {todo.length === 0 ? (
                <p className="px-4 pb-4 text-tinta-2 sm:px-6">Semua tugas sudah dikumpulkan. Alhamdulillah.</p>
              ) : (
                <div className="divide-y divide-garis border-t border-garis">
                  {todo.slice(0, 6).map((t) => (
                    <TaskRow key={t.id} task={t} now={now} href={`/siswa/tugas/${t.id}`} />
                  ))}
                </div>
              )}
            </Panel>
            <Panel title={`Kuis sedang dibuka (${openQuizzes.length})`} flush>
              {openQuizzes.length === 0 ? (
                <p className="px-4 pb-4 text-tinta-2 sm:px-6">Tidak ada kuis yang sedang dibuka.</p>
              ) : (
                <div className="divide-y divide-garis border-t border-garis">
                  {openQuizzes.slice(0, 6).map((q) => (
                    <QuizRow key={q.id} quiz={q} href={`/siswa/kuis/${q.id}`} />
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {courses.length ? (
            <Panel title="Mata pelajaranmu" action={<More href="/siswa/mapel">Lihat semua</More>} flush>
              {/* Geser ke samping; padding diletakkan di daftar agar kartu bisa mentok ke tepi panel */}
              <ul className="-mt-1 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 pt-1 sm:scroll-px-6 sm:px-6 [scrollbar-width:thin]">
                {courses.map((c) => {
                  const { done, total, pendingTasks } = courseProgress(c.id, tasks, quizzes);
                  return (
                    <li key={c.id} className="flex w-[min(78vw,260px)] shrink-0 snap-start [&>article]:w-full">
                      <CourseCard
                        variant="emas"
                        course={c}
                        href={`/siswa/mapel/${c.id}`}
                        tag={c.subject.kode}
                        overlay={total ? `${Math.round((done / total) * 100)}% selesai` : "Belum ada aktivitas"}
                        meta={
                          <span className="inline-flex items-center gap-1.5">
                            <UserCircle aria-hidden className="size-4 shrink-0" />
                            <span className="truncate">{c.teacherName ?? "Guru"}</span>
                          </span>
                        }
                        aside={pendingTasks ? <StatusChip tone="stabilo">{pendingTasks} tugas</StatusChip> : null}
                      />
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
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

        {/* Kolom kanan seperti Dashboard EMAS: kalender dan aktivitas terakhir */}
        <div className="grid min-w-0 gap-6">
          <Panel title="Kalender">
            <MonthCalendar
              year={year}
              month={month}
              events={events}
              todayKey={todayKey}
              selectedKey={selectedDay}
              dayHref={(key) => href({ tanggal: selectedDay === key ? null : key })}
              prevHref={shiftMonth(-1)}
              nextHref={shiftMonth(1)}
            />
          </Panel>

          <Panel title="Aktivitas terakhir">
            {activity.length === 0 ? (
              <p className="text-sm text-tinta-2">Belum ada aktivitas. Materi, tugas, dan kuis yang kamu buka akan muncul di sini.</p>
            ) : (
              <ul className="grid gap-0.5">
                {activity.map((a) => {
                  const { verb, Icon, href: to } = ACTIVITY[a.kind];
                  const subject = a.ta_id ? subjectOf.get(a.ta_id) : null;
                  return (
                    <li key={a.id}>
                      <Link href={to(a.ref_id)} className="group grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-2.5 rounded-md px-1.5 py-2 hover:bg-lembar-2">
                        <Icon aria-hidden className="mt-0.5 size-5 text-tinta-2" />
                        <span className="grid min-w-0 gap-0.5 text-sm leading-snug">
                          <span className="text-tinta">
                            {verb}
                            {a.title ? <span className="font-semibold group-hover:underline"> {a.title}</span> : null}
                          </span>
                          <span className="truncate text-xs text-tinta-2">
                            {formatRelative(a.created_at, now)}
                            {subject && a.kind !== "buka_mapel" ? ` · ${subject}` : null}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
