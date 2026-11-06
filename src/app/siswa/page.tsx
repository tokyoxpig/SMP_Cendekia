import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentClass } from "@/lib/data/queries";
import {
  courseProgress,
  getStudentAttendance,
  getStudentCourses,
  getStudentGrades,
  getStudentQuizzes,
  getStudentTasks,
  type QuizItem,
  type TaskItem,
} from "@/lib/data/student";
import { buttonClass } from "@/components/ui/button";
import { CourseCard, CourseStrip, CourseStripItem } from "@/components/course-card";
import { StatusChip } from "@/components/ui/status-chip";
import { KepalaTanggal, StripHari, JudulBagian, TautanSemua, hariKeDepan, type HariStrip } from "@/components/kalender/kalender";
import { firstName, formatDateTime, formatScore, formatTime, wibDay } from "@/lib/format";

export const metadata: Metadata = { title: "Beranda" };

type Agenda = {
  key: string;
  kind: "tugas" | "kuis";
  title: string;
  subject: TaskItem["course"]["subject"];
  at: string;
  href: string;
  action: string;
  note?: string;
  late?: boolean;
};

const hariPanjang = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });

function agendaDari(tasks: TaskItem[], quizzes: QuizItem[]): Agenda[] {
  return [
    ...tasks.map((t) => ({
      key: `t-${t.id}`,
      kind: "tugas" as const,
      title: t.title,
      subject: t.course.subject,
      at: t.due_at,
      href: `/siswa/tugas/${t.id}`,
      action: t.status === "revisi" ? "Kirim revisi" : "Kumpulkan tugas",
      note: t.status === "revisi" ? "Perlu revisi" : undefined,
      late: t.status === "terlewat",
    })),
    ...quizzes
      .filter((q) => q.closes_at)
      .map((q) => ({
        key: `k-${q.id}`,
        kind: "kuis" as const,
        title: q.title,
        subject: q.course.subject,
        at: q.closes_at!,
        href: `/siswa/kuis/${q.id}`,
        action: q.status === "berlangsung" ? "Lanjutkan kuis" : "Kerjakan kuis",
        note: `Kuis ${q.duration_minutes} menit`,
      })),
  ].sort((a, b) => a.at.localeCompare(b.at));
}

// Satu baris agenda: jam di kiri (kolom tetap), judul dan mapel di kanan
function BarisAgenda({ item, utama }: { item: Agenda; utama: boolean }) {
  return (
    <li className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-3 py-3.5">
      <span className="angka pt-0.5 text-[1.125rem] font-extrabold leading-tight text-tinta">{formatTime(item.at)}</span>
      <div className="grid min-w-0 grid-cols-1 gap-1">
        <Link href={item.href} className="group flex min-w-0 items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-bold leading-snug text-tinta group-hover:text-biru group-hover:underline">{item.title}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[0.875rem] text-tinta-2">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--mapel-${item.subject.color})` }} />
              <span className="min-w-0">
                {item.subject.nama} · <span className="whitespace-nowrap">{item.kind === "tugas" ? "Tugas" : item.note}</span>
              </span>
            </span>
          </span>
          <CaretRight aria-hidden className="mt-1 size-4 shrink-0 text-tinta-3" />
        </Link>
        {item.note && item.kind === "tugas" ? (
          <span>
            <StatusChip tone="stabilo">{item.note}</StatusChip>
          </span>
        ) : null}
        {utama ? (
          <Link href={item.href} className={buttonClass("utama", "md", "mt-2 w-full sm:w-auto sm:justify-self-start")}>
            {item.action}
          </Link>
        ) : null}
      </div>
    </li>
  );
}

export default async function StudentHome({ searchParams }: PageProps<"/siswa">) {
  const viewer = await requireRole("siswa");
  const sp = await searchParams;
  const [kelas, courses, tasks, quizzes, grades, attendance] = await Promise.all([
    getStudentClass(viewer.id),
    getStudentCourses(viewer.id),
    getStudentTasks(viewer.id),
    getStudentQuizzes(viewer.id),
    getStudentGrades(viewer.id),
    getStudentAttendance(viewer.id),
  ]);
  const now = new Date();
  const todayKey = wibDay(now);

  // Blok wajib dashboard siswa (US-26): tenggat 7 hari ke depan, tugas belum
  // dikumpulkan, kuis yang sedang dibuka, dan mapel saya. Nilai tersembunyi tidak pernah tampil.
  const todo = tasks.filter((t) => t.status === "revisi" || t.status === "belum" || (t.status === "terlewat" && t.allow_late));
  const openQuizzes = quizzes.filter((q) => q.status === "tersedia" || q.status === "berlangsung");
  const weekAhead = now.getTime() + 7 * 24 * 3600_000;
  const within7 = (at: string | null) => at !== null && new Date(at).getTime() >= now.getTime() && new Date(at).getTime() <= weekAhead;
  const agenda = agendaDari(
    todo.filter((t) => within7(t.due_at)),
    openQuizzes.filter((q) => within7(q.closes_at)),
  );

  // Strip tujuh hari: hari ini + 6 hari berikutnya
  const selectedKey = typeof sp.tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal) ? sp.tanggal : null;
  const perHari = new Map<string, Agenda[]>();
  for (const a of agenda) {
    const k = wibDay(new Date(a.at));
    perHari.set(k, [...(perHari.get(k) ?? []), a]);
  }
  const days: HariStrip[] = hariKeDepan(now).map(({ key, date }) => ({
    key,
    date,
    titik: (perHari.get(key) ?? []).map((a) => a.subject.color),
    jumlah: perHari.get(key)?.length ?? 0,
    href: selectedKey === key ? "/siswa" : `/siswa?tanggal=${key}`,
  }));
  const shownDays = days.filter((d) => (selectedKey ? d.key === selectedKey : d.jumlah > 0));
  const firstKey = agenda[0]?.key;
  const recent = grades.recent.slice(0, 3);
  const hadir = attendance.rows.filter((r) => r.status === "hadir").length;
  const totalPresensi = attendance.rows.length;

  return (
    <div className="grid grid-cols-1 gap-8">
      <h1 className="sr-only">Beranda</h1>

      <KepalaTanggal
        now={now}
        sapaan={`Assalamu'alaikum, ${firstName(viewer.fullName)}`}
        keterangan={
          agenda.length
            ? `${agenda.length} tenggat dalam 7 hari ke depan${kelas ? ` · Kelas ${kelas.nama}` : ""}`
            : `Tidak ada tenggat dalam 7 hari ke depan${kelas ? ` · Kelas ${kelas.nama}` : ""}`
        }
      >
        <StripHari days={days} todayKey={todayKey} selectedKey={selectedKey} />
      </KepalaTanggal>

      {!kelas ? (
        <p className="rounded-kontrol bg-stabilo-muda px-4 py-3">
          Kamu belum terdaftar di kelas mana pun untuk semester ini. Sampaikan ke wali kelas atau Tata Usaha.
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid min-w-0 grid-cols-1 gap-8">
          {/* Tenggat 7 hari ke depan, dikelompokkan per hari */}
          <section aria-labelledby="judul-tenggat">
            <JudulBagian
              id="judul-tenggat"
              aksi={selectedKey ? <TautanSemua href="/siswa">Tampilkan 7 hari</TautanSemua> : null}
            >
              Tenggat 7 hari ke depan
            </JudulBagian>
            {shownDays.length === 0 ? (
              <p className="rounded-panel bg-lembar px-5 py-6 text-tinta-2">
                {selectedKey ? "Tidak ada tenggat di hari ini." : "Tidak ada tenggat dalam 7 hari ke depan."}
              </p>
            ) : (
              <div className="grid gap-3">
                {shownDays.map((d) => (
                  <div key={d.key} className="rounded-panel bg-lembar px-4 sm:px-5">
                    <h3 className="border-b border-garis py-3 text-[0.9375rem] font-bold text-tinta">
                      {d.key === todayKey ? "Hari ini" : hariPanjang.format(d.date)}
                      {d.key === todayKey ? <span className="font-normal text-tinta-2"> · {hariPanjang.format(d.date)}</span> : null}
                    </h3>
                    {d.jumlah ? (
                      <ul className="divide-y divide-garis">
                        {(perHari.get(d.key) ?? []).map((a) => (
                          <BarisAgenda key={a.key} item={a} utama={a.key === firstKey} />
                        ))}
                      </ul>
                    ) : (
                      <p className="py-4 text-tinta-2">Tidak ada tenggat di hari ini.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="judul-belum">
            <JudulBagian id="judul-belum" aksi={<TautanSemua href="/siswa/tugas" />}>
              Tugas belum dikumpulkan ({todo.length})
            </JudulBagian>
            {todo.length === 0 ? (
              <p className="rounded-panel bg-lembar px-5 py-6 text-tinta-2">Semua tugas sudah dikumpulkan. Alhamdulillah.</p>
            ) : (
              <ul className="divide-y divide-garis rounded-panel bg-lembar">
                {todo.slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <Link href={`/siswa/tugas/${t.id}`} className="group flex items-stretch gap-3 px-4 py-3.5 sm:px-5">
                      <span aria-hidden className="w-1 shrink-0 rounded-full" style={{ background: `var(--mapel-${t.course.subject.color})` }} />
                      <span className="grid min-w-0 flex-1 gap-0.5 sm:flex sm:items-center sm:justify-between sm:gap-4">
                        <span className="min-w-0">
                          <span className="block font-semibold leading-snug group-hover:text-biru group-hover:underline">{t.title}</span>
                          <span className="angka block text-[0.875rem] leading-snug text-tinta-2">
                            <span className={t.status === "terlewat" ? "font-semibold text-merah" : "font-semibold text-tinta"}>
                              {t.status === "terlewat" ? "Lewat tenggat" : "Tenggat"} {formatDateTime(t.due_at)}
                            </span>{" "}
                            · {t.course.subject.nama}
                          </span>
                        </span>
                        {t.status === "revisi" ? (
                          <span className="mt-1 sm:mt-0">
                            <StatusChip tone="stabilo">Perlu revisi</StatusChip>
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="judul-kuis">
            <JudulBagian id="judul-kuis">Kuis sedang dibuka ({openQuizzes.length})</JudulBagian>
            {openQuizzes.length === 0 ? (
              <p className="rounded-panel bg-lembar px-5 py-6 text-tinta-2">Tidak ada kuis yang sedang dibuka.</p>
            ) : (
              <ul className="divide-y divide-garis rounded-panel bg-lembar">
                {openQuizzes.slice(0, 6).map((q) => (
                  <li key={q.id}>
                    <Link href={`/siswa/kuis/${q.id}`} className="group flex items-stretch gap-3 px-4 py-3.5 sm:px-5">
                      <span aria-hidden className="w-1 shrink-0 rounded-full" style={{ background: `var(--mapel-${q.course.subject.color})` }} />
                      <span className="grid min-w-0 flex-1 gap-0.5 sm:flex sm:items-center sm:justify-between sm:gap-4">
                        <span className="min-w-0">
                          <span className="block font-semibold leading-snug group-hover:text-biru group-hover:underline">{q.title}</span>
                          <span className="angka block text-[0.875rem] leading-snug text-tinta-2">
                            {q.closes_at ? (
                              <>
                                <span className="font-semibold text-tinta">Tutup {formatDateTime(q.closes_at)}</span> ·{" "}
                              </>
                            ) : null}
                            {q.course.subject.nama} · <span className="whitespace-nowrap">{q.duration_minutes} menit</span>
                          </span>
                        </span>
                        {/* Bagian ini sudah berarti "bisa dikerjakan"; hanya kuis yang sudah dimulai diberi tanda */}
                        {q.status === "berlangsung" ? (
                          <span className="mt-1 sm:mt-0">
                            <StatusChip tone="stabilo">Sedang dikerjakan</StatusChip>
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-8">
          {courses.length ? (
            <section aria-labelledby="judul-mapel">
              <JudulBagian id="judul-mapel" aksi={<TautanSemua href="/siswa/mapel">Lihat semua</TautanSemua>}>
                Mata pelajaranmu
              </JudulBagian>
              <CourseStrip>
                {courses.map((c) => {
                  const { done, total, pendingTasks } = courseProgress(c.id, tasks, quizzes);
                  return (
                    <CourseStripItem key={c.id}>
                      <CourseCard
                        course={c}
                        href={`/siswa/mapel/${c.id}`}
                        tag={c.subject.kode}
                        sampul="pendek"
                        person={c.teacherName ?? "Guru"}
                        progress={{ done, total }}
                        aside={pendingTasks ? <StatusChip tone="stabilo">{pendingTasks} tugas</StatusChip> : null}
                      />
                    </CourseStripItem>
                  );
                })}
              </CourseStrip>
            </section>
          ) : null}

          <section aria-labelledby="judul-nilai">
            <JudulBagian id="judul-nilai" aksi={<TautanSemua href="/siswa/nilai" />}>
              Nilai terbaru
            </JudulBagian>
            {recent.length === 0 ? (
              <p className="rounded-panel bg-lembar px-5 py-6 text-tinta-2">Belum ada nilai.</p>
            ) : (
              <ul className="divide-y divide-garis rounded-panel bg-lembar">
                {recent.map((r) => (
                  <li key={`${r.kind}-${r.id}`}>
                    <Link
                      href={r.kind === "tugas" ? `/siswa/tugas/${r.id}` : `/siswa/kuis/${r.id}`}
                      className="group flex items-center gap-3 px-4 py-3 sm:px-5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold group-hover:text-biru group-hover:underline">{r.title}</span>
                        <span className="block truncate text-[0.875rem] text-tinta-2">
                          {r.kind === "tugas" ? "Tugas" : "Kuis"} · {r.course.subject.nama}
                        </span>
                      </span>
                      <span className="angka text-[1.75rem] font-black leading-none text-tinta">{formatScore(r.score)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="judul-hadir">
            <JudulBagian id="judul-hadir" aksi={<TautanSemua href="/siswa/presensi" />}>
              Kehadiran
            </JudulBagian>
            <div className="rounded-panel bg-lembar px-5 py-4">
              {totalPresensi ? (
                <p className="flex items-baseline gap-2">
                  <span className="angka text-[2rem] font-black leading-none">{Math.round((hadir / totalPresensi) * 100)}%</span>
                  <span className="text-tinta-2">
                    hadir, {hadir} dari {totalPresensi} pertemuan
                  </span>
                </p>
              ) : (
                <p className="text-tinta-2">Belum ada catatan presensi.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
