import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getTeacherDashboard, getTeacherHome } from "@/lib/data/teacher";
import { GradingList } from "@/components/emas/grading-list";
import { StatusChip } from "@/components/ui/status-chip";
import { buttonClass } from "@/components/ui/button";
import { CourseCard, CourseGrid, CourseStrip, CourseStripItem } from "@/components/course-card";
import { KepalaTanggal, JudulBagian, TautanSemua } from "@/components/kalender/kalender";
import { firstName, formatDate, formatDateTime, wibDay } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Course } from "@/lib/types";

export const metadata: Metadata = { title: "Beranda" };

type Jenis = "semua" | "tugas" | "kuis";
const JENIS_LABEL: Record<Jenis, string> = { semua: "Semua", tugas: "Tugas", kuis: "Esai kuis" };
const KUIS_AWAL = 3;

// Lembar putih untuk isi bagian
function Lembar({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-panel bg-lembar ${className}`}>{children}</div>;
}

// Beranda guru (sistem "Kalender Sekolah"), disusun ulang setelah audit (critique 6 Nov 2026):
// - pita tanggal ringkas di desktop agar pekerjaan langsung terlihat
// - tiga tingkat: utama = tugas yang harus dinilai; sekunder = kuis berlangsung dan kelas;
//   kolom samping = presensi (dengan tombol isi), wali kelas, tahfiz
// Tenggat sengaja tidak ditampilkan di beranda guru (permintaan pengguna).
export default async function TeacherHome({ searchParams }: PageProps<"/guru">) {
  const viewer = await requireRole("guru");
  const sp = await searchParams;
  const jenis: Jenis = sp.jenis === "tugas" || sp.jenis === "kuis" ? sp.jenis : "semua";
  const now = new Date();
  const todayKey = wibDay(now);
  // Rentang bulan ini (WIB) untuk data beranda
  const [year, month] = todayKey.slice(0, 7).split("-").map(Number);
  const monthStart = new Date(Date.UTC(year, month - 1, 1) - 7 * 3600_000);
  const monthEnd = new Date(Date.UTC(year, month, 1) - 7 * 3600_000);

  const [{ courses, grading, recent, students }, extra] = await Promise.all([
    getTeacherHome(viewer.id, { start: monthStart, end: monthEnd }),
    getTeacherDashboard(viewer.id),
  ]);
  const studentsOf = (classId: string) => students.get(classId) ?? 0;
  const courseName = (c: Course) => `${c.subject.nama} ${c.class.nama}`;
  const hrefJenis = (v: Jenis) => (v === "semua" ? "/guru" : `/guru?jenis=${v}`);

  const rows = grading.filter((g) => jenis === "semua" || g.kind === jenis);
  const totalPending = rows.reduce((sum, r) => sum + r.pending, 0);

  const pendingByCourse = new Map<string, number>();
  for (const g of grading) pendingByCourse.set(g.course.id, (pendingByCourse.get(g.course.id) ?? 0) + g.pending);
  const recentCourses = recent.length ? recent : courses;
  const kuisAwal = extra.running.slice(0, KUIS_AWAL);
  const kuisSisa = extra.running.slice(KUIS_AWAL);

  const barisKuis = (q: (typeof extra.running)[number]) => (
    <li key={q.id}>
      <Link href={q.href} className="group flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold group-hover:text-biru group-hover:underline">{q.title}</span>
          <span className="angka block text-[0.875rem] leading-snug text-tinta-2">
            <span className="font-semibold text-tinta">Tutup {formatDateTime(q.closes_at)}</span> · {courseName(q.course)}
          </span>
        </span>
        <CaretRight aria-hidden className="size-4 shrink-0 text-tinta-3" />
      </Link>
    </li>
  );

  return (
    <div className="grid grid-cols-1 gap-8">
      <h1 className="sr-only">Beranda</h1>

      <KepalaTanggal now={now} sapaan={`Assalamu'alaikum, ${firstName(viewer.fullName)}`} ringkas />

      {courses.length === 0 ? (
        <p className="rounded-kontrol bg-stabilo-muda px-4 py-3">
          Anda belum mengampu kelas mana pun di semester ini. Admin sekolah yang menetapkan guru pengampu, jadi hubungi Tata Usaha.
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_21rem] 2xl:grid-cols-[minmax(0,1fr)_23rem]">
        {/* HP: semua bagian satu urutan (tugas -> presensi -> kuis -> kelas -> wali -> tahfiz);
            desktop: kolom utama dan kolom samping */}
        <div className="contents xl:grid xl:min-w-0 xl:grid-cols-1 xl:gap-10">
          {/* Fokus utama halaman */}
          <section aria-labelledby="judul-dinilai" className="order-1 xl:order-none">
            <JudulBagian id="judul-dinilai" tingkat={1}>
              Tugas yang harus dinilai{" "}
              <span className="angka ml-1 inline-grid min-w-9 place-items-center rounded-full bg-stabilo px-2.5 py-0.5 align-middle text-[1rem] font-black text-stabilo-tinta">
                {totalPending}
              </span>
            </JudulBagian>
            <Lembar className="px-4 sm:px-5">
              <nav aria-label="Jenis pekerjaan" className="-mx-4 flex gap-1 border-b border-garis px-2.5 sm:-mx-5 sm:px-3.5">
                {(["semua", "tugas", "kuis"] as const).map((v) => (
                  <Link
                    key={v}
                    href={hrefJenis(v)}
                    aria-current={jenis === v ? "page" : undefined}
                    scroll={false}
                    className={cn(
                      "-mb-px inline-flex min-h-12 items-center border-b-[3px] px-2.5 text-[0.9375rem] transition-colors duration-150",
                      jenis === v ? "border-biru font-bold text-biru" : "border-transparent text-tinta-2 hover:text-tinta",
                    )}
                  >
                    {JENIS_LABEL[v]}
                  </Link>
                ))}
              </nav>
              {rows.length === 0 ? (
                <p className="py-6 text-tinta-2">
                  {grading.length ? `Tidak ada ${JENIS_LABEL[jenis].toLowerCase()} yang menunggu nilai.` : "Semua pekerjaan siswa sudah dinilai. Alhamdulillah."}
                </p>
              ) : (
                <GradingList rows={rows} now={now} titleHref={(r) => `/guru/kelas/${r.course.id}/penilaian`} />
              )}
            </Lembar>
          </section>

          <section aria-labelledby="judul-kuis" className="order-3 xl:order-none">
            <JudulBagian id="judul-kuis">Kuis sedang berlangsung ({extra.running.length})</JudulBagian>
            {extra.running.length === 0 ? (
              <Lembar className="px-5 py-6 text-tinta-2">Tidak ada kuis yang sedang dibuka.</Lembar>
            ) : (
              <Lembar>
                <ul className="divide-y divide-garis">{kuisAwal.map(barisKuis)}</ul>
                {kuisSisa.length ? (
                  <details className="group/kuis border-t border-garis">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-[0.9375rem] font-bold text-biru sm:px-5 [&::-webkit-details-marker]:hidden">
                      <span className="group-open/kuis:hidden">Tampilkan semua ({extra.running.length})</span>
                      <span className="hidden group-open/kuis:inline">Tampilkan lebih sedikit</span>
                    </summary>
                    <ul className="divide-y divide-garis border-t border-garis">{kuisSisa.map(barisKuis)}</ul>
                  </details>
                ) : null}
              </Lembar>
            )}
          </section>

          {courses.length ? (
            <section aria-labelledby="judul-kelas" className="order-4 xl:order-none">
              <JudulBagian id="judul-kelas" aksi={<TautanSemua href="/guru/kelas">Kelas saya</TautanSemua>}>
                Kelas yang baru diakses
              </JudulBagian>
              <div className="md:hidden">
                <CourseStrip>
                {recentCourses.map((c) => {
                  const pending = pendingByCourse.get(c.id) ?? 0;
                  return (
                    <CourseStripItem key={c.id}>
                      <CourseCard
                        course={c}
                        href={`/guru/kelas/${c.id}/minggu`}
                        tag={`${c.subject.kode} · ${c.class.nama}`}
                        meta={`Kelas ${c.class.nama} · ${studentsOf(c.class.id)} siswa`}
                        aside={pending ? <StatusChip tone="stabilo">{pending} perlu dinilai</StatusChip> : null}
                        actionLabel="Buka kelas"
                        sampul="pendek"
                        kunci="geser"
                      />
                    </CourseStripItem>
                  );
                })}
                </CourseStrip>
              </div>
              <div className="hidden md:block">
              <CourseGrid>
                {recentCourses.map((c) => {
                  const pending = pendingByCourse.get(c.id) ?? 0;
                  return (
                    <div key={c.id} className="flex [&>article]:w-full">
                      <CourseCard
                        course={c}
                        href={`/guru/kelas/${c.id}/minggu`}
                        tag={`${c.subject.kode} · ${c.class.nama}`}
                        meta={`Kelas ${c.class.nama} · ${studentsOf(c.class.id)} siswa`}
                        aside={pending ? <StatusChip tone="stabilo">{pending} perlu dinilai</StatusChip> : null}
                        actionLabel="Buka kelas"
                        sampul="pendek"
                      />
                    </div>
                  );
                })}
              </CourseGrid>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="contents xl:grid xl:min-w-0 xl:grid-cols-1 xl:gap-8" aria-label="Presensi, perwalian, dan tahfiz">
          {extra.attendance.length ? (
            <section aria-labelledby="judul-presensi" className="order-2 xl:order-none">
              <JudulBagian id="judul-presensi" tingkat={3}>
                Presensi terakhir
              </JudulBagian>
              <ul className="divide-y divide-garis rounded-panel bg-lembar">
                {extra.attendance.map((a) => (
                  <li key={a.course.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <span className="min-w-0">
                      <Link href={a.href} className="block font-semibold leading-snug hover:text-biru hover:underline">
                        {a.course.subject.nama} <span className="whitespace-nowrap">{a.course.class.nama}</span>
                      </Link>
                      <span className={a.last ? "angka block text-[0.875rem] text-tinta-2" : "block text-[0.875rem] font-semibold text-merah"}>
                        {a.last ? `Terakhir ${formatDate(a.last)}` : "Belum ada pertemuan"}
                      </span>
                    </span>
                    <Link href={`/guru/kelas/${a.course.id}/presensi/baru`} className={buttonClass(a.last ? "kedua" : "utama", "sm", "shrink-0")}>
                      Isi presensi
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {extra.wali.map((k) => (
            <section key={k.id} aria-labelledby={`judul-wali-${k.id}`} className="order-5 xl:order-none">
              <JudulBagian id={`judul-wali-${k.id}`} tingkat={3}>
                Wali kelas {k.nama}
              </JudulBagian>
              <Lembar className="grid gap-3 p-4 sm:p-5">
                <p className="text-[0.9375rem] text-tinta-2">Rekap nilai dan presensi semua mapel di kelas Anda, serta ringkasan laporan untuk orang tua.</p>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/guru/wali/${k.id}/nilai`} className={buttonClass("kedua", "sm")}>
                    Rekap kelas
                  </Link>
                  <Link href={`/guru/wali/${k.id}/laporan`} className={buttonClass("kedua", "sm")}>
                    Laporan
                  </Link>
                </div>
              </Lembar>
            </section>
          ))}

          {extra.tahfiz.map((t) => (
            <section key={t.classId} aria-labelledby={`judul-tahfiz-${t.classId}`} className="order-6 xl:order-none">
              <JudulBagian id={`judul-tahfiz-${t.classId}`} tingkat={3} aksi={<TautanSemua href={`/guru/tahfiz/${t.classId}`}>Catat setoran</TautanSemua>}>
                Tahfiz {t.nama}
              </JudulBagian>
              <Lembar className="p-4 sm:p-5">
                {t.missing.length === 0 ? (
                  <p className="text-[0.9375rem] text-tinta-2">Semua {t.total} siswa sudah setor minggu ini.</p>
                ) : (
                  <>
                    <p className="flex items-baseline gap-2">
                      <span className="angka text-[1.75rem] font-black leading-none">{t.missing.length}</span>
                      <span className="text-tinta-2">dari {t.total} siswa belum setor minggu ini</span>
                    </p>
                    <p className="mt-2 text-[0.9375rem]">
                      {t.missing.slice(0, 12).map((m) => m.full_name).join(", ")}
                      {t.missing.length > 12 ? `, dan ${t.missing.length - 12} lainnya` : ""}
                    </p>
                  </>
                )}
              </Lembar>
            </section>
          ))}
        </aside>
      </div>
    </div>
  );
}
