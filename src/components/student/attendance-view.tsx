import { getStudentAttendance } from "@/lib/data/student";
import { getAttendanceRecap } from "@/lib/data/presensi";
import { hadirPercent } from "@/lib/attendance";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { AttendanceDonut } from "@/components/student/attendance-donut";
import { SectionTitle, Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { formatDate } from "@/lib/format";
import { ATTENDANCE_LABEL, type AttendanceStatus } from "@/lib/types";

const TONE: Record<AttendanceStatus, "sukses" | "netral" | "merah"> = {
  hadir: "sukses",
  sakit: "netral",
  izin: "netral",
  alpa: "merah",
};

// Rekap kehadiran satu siswa (US-12): diagram ringkasan, lalu per mapel jumlah
// Hadir, Sakit, Izin, Alpa dan persentase kehadiran (Hadir dibagi total pertemuan
// sejak masuk kelas), yang bisa dibuka untuk melihat tanggal tiap pertemuan.
export async function AttendanceView({ studentId }: { studentId: string }) {
  const [{ courses, rows }, recap] = await Promise.all([getStudentAttendance(studentId), getAttendanceRecap({ studentId })]);
  const recapOf = new Map(recap.map((r) => [r.ta_id, r]));
  const perCourse = courses
    .map((c) => {
      const meetings = rows.filter((r) => r.course.id === c.id);
      const r = recapOf.get(c.id);
      return { course: c, meetings, recap: r, percent: r?.total ? hadirPercent(r) : null };
    })
    .filter((x) => x.meetings.length > 0 || x.recap?.total);

  if (!rows.length) return <p className="text-tinta-2">Belum ada catatan presensi.</p>;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
      <Sheet className="p-5 sm:p-6 lg:sticky lg:top-32">
        <h2 className="mb-4 text-[1.1875rem] font-extrabold text-tinta">Ringkasan</h2>
        <AttendanceDonut statuses={rows.map((r) => r.status)} layout="tumpuk" />
      </Sheet>

      <section className="min-w-0">
        <SectionTitle>Per mata pelajaran</SectionTitle>
          <div className="grid gap-2">
            {perCourse.map((x) => (
              // name sama = akordeon eksklusif: membuka satu mata pelajaran menutup yang lain (seperti halaman Nilai)
              <details key={x.course.id} name="presensi-mata-pelajaran" className="group overflow-hidden rounded-panel bg-lembar">
                <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-lembar-2 sm:px-5 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-tinta">{x.course.subject.nama}</span>
                    {/* Ditulis lengkap, bukan singkatan H/S/I/A, agar langsung terbaca */}
                    <span className="angka block text-sm text-tinta-2">
                      {x.recap?.hadir ?? 0} hadir · {x.recap?.sakit ?? 0} sakit · {x.recap?.izin ?? 0} izin ·{" "}
                      <span className={x.recap?.alpa ? "font-semibold text-merah" : undefined}>{x.recap?.alpa ?? 0} alpa</span>
                    </span>
                  </span>
                  <span className="grid justify-items-end leading-tight">
                    <span className="angka text-2xl font-extrabold text-tinta">{x.percent === null ? "–" : `${x.percent}%`}</span>
                    <span className="text-[0.75rem] text-tinta-2">kehadiran</span>
                  </span>
                  <CaretDown aria-hidden className="size-4 shrink-0 text-tinta-2 transition-transform duration-150 group-open:rotate-180" />
                </summary>
                <ul className="divide-y divide-garis border-t border-garis">
                  {x.meetings.map((r) => (
                    <li key={r.meeting_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:pl-10">
                      <span className="angka w-28 shrink-0 text-sm text-tinta-2">{formatDate(r.meeting.meeting_date)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="text-sm text-tinta-2">Pertemuan {r.meeting.number}</span>
                        {r.meeting.topic ? <span> · {r.meeting.topic}</span> : null}
                        {r.note ? <span className="block text-sm text-tinta-2">{r.note}</span> : null}
                      </span>
                      <StatusChip tone={TONE[r.status]}>{ATTENDANCE_LABEL[r.status]}</StatusChip>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
      </section>
    </div>
  );
}
