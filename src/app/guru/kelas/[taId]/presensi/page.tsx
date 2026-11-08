import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, Plus } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { getAttendanceRecap } from "@/lib/data/presensi";
import { SectionTitle, Sheet } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { hadirPercent } from "@/lib/attendance";
import type { AttendanceStatus, Meeting } from "@/lib/types";

export const metadata: Metadata = { title: "Presensi" };

// Presensi satu ruang mapel (US-10): daftar pertemuan dan rekap per siswa.
// Persentase kehadiran = Hadir dibagi total pertemuan sejak siswa masuk kelas (R-23).
export default async function TeacherAttendancePage({ params }: PageProps<"/guru/kelas/[taId]/presensi">) {
  await requireRole("guru");
  const { taId } = await params;
  const course = await getCourse(taId);
  const [roster, recapRows, [meetingsData, att]] = await Promise.all([
    getClassRoster(course.class.id),
    getAttendanceRecap({ taIds: [taId] }),
    db((tx) =>
      Promise.all([
        tx.meetings.findMany({
          where: { ta_id: taId },
          select: { id: true, ta_id: true, number: true, meeting_date: true, topic: true },
          orderBy: { number: "desc" },
        }),
        tx.attendance.findMany({ where: { meetings: { ta_id: taId } }, select: { meeting_id: true, status: true } }),
      ]),
    ),
  ]);
  const meetings = meetingsData as Meeting[];
  const rows = att as { meeting_id: string; status: AttendanceStatus }[];
  const recapOf = new Map(recapRows.map((r) => [r.student_id, r]));
  const perMeeting = (id: string) => rows.filter((r) => r.meeting_id === id);

  return (
    <div className="grid grid-cols-1 gap-8">
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <SectionTitle>Pertemuan</SectionTitle>
          <ButtonLink href={`/guru/kelas/${taId}/presensi/baru`}>
            <Plus aria-hidden /> Presensi baru
          </ButtonLink>
        </div>
        {meetings.length === 0 ? (
          <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
            Belum ada pertemuan. Tekan Presensi baru untuk mengisi kehadiran hari ini.
          </p>
        ) : (
          <Sheet className="divide-y divide-garis overflow-hidden">
            {meetings.map((m) => {
              const filled = perMeeting(m.id);
              const absent = filled.filter((r) => r.status === "alpa").length;
              return (
                <Link key={m.id} href={`/guru/kelas/${taId}/presensi/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-lembar-2">
                  <span className="angka w-10 font-display text-lg font-bold text-tinta-2">{m.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.topic ?? `Pertemuan ${m.number}`}</span>
                    <span className="angka text-sm text-tinta-2">
                      {formatDate(m.meeting_date)} · {filled.length}/{roster.length} terisi{absent ? ` · ${absent} alpa` : ""}
                    </span>
                  </span>
                  <CaretRight aria-hidden className="size-4 text-tinta-2" />
                </Link>
              );
            })}
          </Sheet>
        )}
      </section>

      {meetings.length > 0 && roster.length > 0 ? (
        <section>
          <SectionTitle>Rekap kehadiran</SectionTitle>
          <p className="mb-3 text-sm text-tinta-2">Persentase = Hadir dibagi jumlah pertemuan sejak siswa masuk kelas.</p>
          <Sheet className="overflow-x-auto">
            {/* HP: kartu per siswa (T-08) */}
            <ul className="divide-y divide-garis md:hidden">
              {roster.map((s) => {
                const r = recapOf.get(s.id);
                const pct = r ? hadirPercent(r) : null;
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0">
                      <span className="block truncate">{s.full_name}</span>
                      <span className="angka text-sm text-tinta-2">
                        H {r?.hadir ?? 0} · S {r?.sakit ?? 0} · I {r?.izin ?? 0} ·{" "}
                        <span className={r?.alpa ? "font-semibold text-merah" : undefined}>A {r?.alpa ?? 0}</span>
                      </span>
                    </span>
                    <span className="angka shrink-0 font-display text-lg font-bold">{pct === null ? "-" : `${pct}%`}</span>
                  </li>
                );
              })}
            </ul>
            <table className="hidden w-full min-w-[520px] text-left md:table">
              <thead className="text-sm text-tinta-2">
                <tr className="border-b border-garis">
                  <th scope="col" className="px-4 py-2.5 font-medium">Nama</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Hadir</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Sakit</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Izin</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Alpa</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Kehadiran</th>
                </tr>
              </thead>
              <tbody className="angka divide-y divide-garis">
                {roster.map((s) => {
                  const r = recapOf.get(s.id);
                  const pct = r ? hadirPercent(r) : null;
                  return (
                    <tr key={s.id}>
                      <th scope="row" className="px-4 py-2.5 font-normal">{s.full_name}</th>
                      <td className="px-3 py-2.5 text-right">{r?.hadir ?? 0}</td>
                      <td className="px-3 py-2.5 text-right">{r?.sakit ?? 0}</td>
                      <td className="px-3 py-2.5 text-right">{r?.izin ?? 0}</td>
                      <td className={r?.alpa ? "px-3 py-2.5 text-right font-semibold text-merah" : "px-3 py-2.5 text-right"}>{r?.alpa ?? 0}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{pct === null ? "-" : `${pct}%`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Sheet>
        </section>
      ) : null}
    </div>
  );
}
