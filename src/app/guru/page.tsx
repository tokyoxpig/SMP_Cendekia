import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpenText, CalendarBlank, CheckSquare, ClipboardText, Exam, Gauge } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getTeacherDashboard, getTeacherHome, type ActivityKind } from "@/lib/data/teacher";
import { GradingList } from "@/components/emas/grading-list";
import { Block } from "@/components/emas/block";
import { CourseCard } from "@/components/course-card";
import { StatusChip } from "@/components/ui/status-chip";
import { PageTitle } from "@/components/emas/page-title";
import { FilterMenu } from "@/components/emas/filter-menu";
import { MonthCalendar, type DayEvent } from "@/components/emas/month-calendar";
import { describeDue, formatDate, formatDateTime, formatRelative, formatTime, wibDay } from "@/lib/format";
import type { Course } from "@/lib/types";

export const metadata: Metadata = { title: "Beranda" };

function More({ href, children = "Semua" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-sm font-medium text-(--emas-tautan) hover:underline md:min-h-0">
      {children}
    </Link>
  );
}

type Jenis = "semua" | "tugas" | "kuis";
const JENIS_LABEL: Record<Jenis, string> = { semua: "Semua pekerjaan", tugas: "Tugas", kuis: "Esai kuis" };
const ACTIVITY_ICON: Record<ActivityKind, typeof ClipboardText> = {
  materi: BookOpenText,
  tugas: ClipboardText,
  kuis: Exam,
  minggu: CalendarBlank,
  nilai: CheckSquare,
};

export default async function TeacherHome({ searchParams }: PageProps<"/guru">) {
  const viewer = await requireRole("guru");
  const sp = await searchParams;
  const jenis: Jenis = sp.jenis === "tugas" || sp.jenis === "kuis" ? sp.jenis : "semua";
  const now = new Date();
  const todayKey = wibDay(now);
  const [year, month] = (typeof sp.bulan === "string" && /^\d{4}-\d{2}$/.test(sp.bulan) ? sp.bulan : todayKey.slice(0, 7)).split("-").map(Number);
  // Batas bulan dalam WIB (UTC+7)
  const monthStart = new Date(Date.UTC(year, month - 1, 1) - 7 * 3600_000);
  const monthEnd = new Date(Date.UTC(year, month, 1) - 7 * 3600_000);
  const selectedDay = typeof sp.tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal) ? sp.tanggal : null;

  const [{ courses, grading, calendar, activity, recent, students }, extra] = await Promise.all([
    getTeacherHome(viewer.id, { start: monthStart, end: monthEnd }),
    getTeacherDashboard(viewer.id),
  ]);
  const studentsOf = (classId: string) => students.get(classId) ?? 0;
  const courseName = (c: Course) => `${c.subject.nama} ${c.class.nama}`;

  // Tautan yang mempertahankan pilihan lain di URL
  const href = (next: Record<string, string | null>) => {
    const cur: Record<string, string | null> = {
      jenis: jenis === "semua" ? null : jenis,
      bulan: typeof sp.bulan === "string" ? sp.bulan : null,
      tanggal: selectedDay,
      ...next,
    };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(cur)) if (v) params.set(k, v);
    const s = params.toString();
    return `/guru${s ? `?${s}` : ""}`;
  };
  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    return href({ bulan: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, tanggal: null });
  };

  const rows = grading.filter((g) => jenis === "semua" || g.kind === jenis);
  const totalPending = rows.reduce((sum, r) => sum + r.pending, 0);

  const events: Record<string, DayEvent[]> = {};
  for (const e of calendar) {
    const key = wibDay(new Date(e.at));
    (events[key] ??= []).push({
      key: `${e.kind}-${e.id}`,
      kind: e.kind,
      title: e.title,
      time: formatTime(e.at),
      course: courseName(e.course),
      href: e.kind === "tugas" ? `/guru/kelas/${e.course.id}/tugas/${e.id}` : `/guru/kelas/${e.course.id}/kuis/${e.id}`,
    });
  }

  const pendingByCourse = new Map<string, number>();
  for (const g of grading) pendingByCourse.set(g.course.id, (pendingByCourse.get(g.course.id) ?? 0) + g.pending);
  const recentCourses = recent.length ? recent : courses;

  return (
    <>
      <PageTitle icon={<Gauge aria-hidden weight="fill" />} title="Beranda" />

      {courses.length === 0 ? (
        <p className="mb-5 rounded-md bg-(--emas-kuning-muda) px-4 py-3">
          Anda belum mengampu kelas mana pun di semester ini. Admin sekolah yang menetapkan guru pengampu, jadi hubungi Tata Usaha.
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid min-w-0 gap-5">
          <Block title="Perlu dinilai">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <FilterMenu
                label="Jenis"
                value={jenis}
                options={(["semua", "tugas", "kuis"] as const).map((v) => ({ value: v, label: JENIS_LABEL[v], href: href({ jenis: v === "semua" ? null : v }) }))}
              />
              {totalPending ? (
                <p className="ml-auto text-sm text-tinta-2">
                  <span className="angka font-semibold text-tinta">{totalPending}</span> pekerjaan menunggu nilai
                </p>
              ) : null}
            </div>
            {rows.length === 0 ? (
              <p className="rounded-md border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
                {grading.length ? `Tidak ada ${JENIS_LABEL[jenis].toLowerCase()} yang menunggu nilai.` : "Semua pekerjaan siswa sudah dinilai."}
              </p>
            ) : (
              <GradingList rows={rows} now={now} titleHref={(r) => `/guru/kelas/${r.course.id}/penilaian`} />
            )}
          </Block>

          {courses.length ? (
            <Block title="Kelas yang baru diakses" action={<More href="/guru/kelas">Kelas saya</More>}>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
                {recentCourses.map((c) => {
                  const pending = pendingByCourse.get(c.id) ?? 0;
                  return (
                    <li key={c.id} className="flex [&>article]:w-full">
                      <CourseCard
                        variant="emas"
                        course={c}
                        href={`/guru/kelas/${c.id}/minggu`}
                        tag={c.subject.kode}
                        overlay={`${studentsOf(c.class.id)} siswa`}
                        meta={`Kelas ${c.class.nama}`}
                        aside={pending ? <StatusChip tone="stabilo">{pending} perlu dinilai</StatusChip> : null}
                      />
                    </li>
                  );
                })}
              </ul>
            </Block>
          ) : null}
        </div>

        <div className="grid min-w-0 gap-5">
          {extra.wali.map((k) => (
            <Block key={k.id} title={`Wali kelas ${k.nama}`}>
              <p className="mb-3 text-sm text-tinta-2">Rekap nilai dan presensi semua mapel di kelas Anda, serta ringkasan laporan untuk orang tua.</p>
              <div className="flex flex-wrap gap-2">
                <Link href={`/guru/wali/${k.id}/nilai`} className="text-sm font-semibold text-(--emas-tautan) hover:underline">
                  Rekap kelas
                </Link>
                <span aria-hidden className="text-tinta-2">·</span>
                <Link href={`/guru/wali/${k.id}/laporan`} className="text-sm font-semibold text-(--emas-tautan) hover:underline">
                  Laporan
                </Link>
              </div>
            </Block>
          ))}

          {extra.tahfiz.map((t) => (
            <Block key={t.classId} title={`Tahfiz ${t.nama}`} action={<More href={`/guru/tahfiz/${t.classId}`}>Catat setoran</More>}>
              {t.missing.length === 0 ? (
                <p className="text-sm text-tinta-2">Semua {t.total} siswa sudah setor minggu ini.</p>
              ) : (
                <>
                  <p className="mb-2 text-sm text-tinta-2">
                    <span className="angka font-semibold text-tinta">{t.missing.length}</span> dari {t.total} siswa belum ada setoran minggu ini:
                  </p>
                  <p className="text-sm">{t.missing.slice(0, 12).map((m) => m.full_name).join(", ")}{t.missing.length > 12 ? `, dan ${t.missing.length - 12} lainnya` : ""}</p>
                </>
              )}
            </Block>
          ))}

          <Block title="Tenggat terdekat">
            {extra.upcoming.length === 0 ? (
              <p className="text-sm text-tinta-2">Tidak ada tenggat tugas atau jadwal tutup kuis dalam 7 hari.</p>
            ) : (
              <ul className="grid gap-2">
                {extra.upcoming.slice(0, 6).map((u) => (
                  <li key={`${u.kind}-${u.id}`}>
                    <Link href={u.href} className="grid rounded-md px-1.5 py-1 hover:bg-lembar-2">
                      <span className="text-sm font-medium">{u.title}</span>
                      <span className="angka text-[0.8125rem] text-tinta-2">
                        {u.kind === "tugas" ? "Tugas" : "Kuis tutup"} · {courseName(u.course)} · {describeDue(u.at, now)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block title="Kuis sedang berlangsung">
            {extra.running.length === 0 ? (
              <p className="text-sm text-tinta-2">Tidak ada kuis yang sedang dibuka.</p>
            ) : (
              <ul className="grid gap-2">
                {extra.running.map((q) => (
                  <li key={q.id}>
                    <Link href={q.href} className="grid rounded-md px-1.5 py-1 hover:bg-lembar-2">
                      <span className="text-sm font-medium">{q.title}</span>
                      <span className="angka text-[0.8125rem] text-tinta-2">
                        {courseName(q.course)} · tutup {formatDateTime(q.closes_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          {extra.attendance.length ? (
            <Block title="Presensi terakhir">
              <ul className="grid gap-1">
                {extra.attendance.map((a) => (
                  <li key={a.course.id}>
                    <Link href={a.href} className="flex items-baseline justify-between gap-3 rounded-md px-1.5 py-1 hover:bg-lembar-2">
                      <span className="min-w-0 truncate text-sm">{courseName(a.course)}</span>
                      <span className={a.last ? "angka shrink-0 text-[0.8125rem] text-tinta-2" : "shrink-0 text-[0.8125rem] text-merah"}>
                        {a.last ? formatDate(a.last) : "Belum ada"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Block>
          ) : null}

          <Block title="Kalender">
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
          </Block>

          <Block title="Aktivitas terakhir">
            {activity.length === 0 ? (
              <p className="text-sm text-tinta-2">Belum ada aktivitas. Tambahkan materi, tugas, atau kuis di kelas Anda.</p>
            ) : (
              <ul className="grid gap-0.5">
                {activity.map((a) => {
                  const Icon = ACTIVITY_ICON[a.kind];
                  return (
                    <li key={a.key}>
                      <Link href={a.href} className="group grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2.5 rounded-md px-1.5 py-2 hover:bg-lembar-2">
                        <Icon aria-hidden className="mt-0.5 size-5 text-tinta-2" />
                        <span className="grid min-w-0 gap-0.5 text-sm leading-snug">
                          <span className="text-tinta">
                            {a.verb} <span className="font-semibold group-hover:underline">{a.title}</span>
                            {a.detail ? <span className="text-tinta-2"> milik {a.detail}</span> : null}
                          </span>
                          <span className="truncate text-xs text-tinta-2">
                            {formatRelative(a.at, now)} · {courseName(a.course)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Block>
        </div>
      </div>
    </>
  );
}
