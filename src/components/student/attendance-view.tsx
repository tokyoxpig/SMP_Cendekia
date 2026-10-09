import { getStudentAttendance } from "@/lib/data/student";
import { AttendanceSummary } from "@/components/student/attendance-summary";
import { SectionTitle, Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { SubjectSwatch } from "@/components/subject";
import { formatDate } from "@/lib/format";
import { ATTENDANCE_LABEL, type AttendanceStatus } from "@/lib/types";

const TONE: Record<AttendanceStatus, "sukses" | "netral" | "merah"> = {
  hadir: "sukses",
  sakit: "netral",
  izin: "netral",
  alpa: "merah",
};

// Rekap kehadiran satu siswa (US-8): ringkasan, per mapel, dan riwayat
export async function AttendanceView({ studentId }: { studentId: string }) {
  const { courses, rows } = await getStudentAttendance(studentId);
  const perCourse = courses
    .map((c) => {
      const mine = rows.filter((r) => r.course.id === c.id);
      return {
        course: c,
        total: mine.length,
        hadir: mine.filter((r) => r.status === "hadir").length,
        alpa: mine.filter((r) => r.status === "alpa").length,
      };
    })
    .filter((x) => x.total > 0);

  return (
    <div className="grid gap-8">
      <AttendanceSummary statuses={rows.map((r) => r.status)} />

      {perCourse.length > 0 ? (
        <section>
          <SectionTitle>Per mata pelajaran</SectionTitle>
          <Sheet className="divide-y divide-garis">
            {perCourse.map((x) => (
              <div key={x.course.id} className="flex items-center gap-3 px-4 py-3">
                <SubjectSwatch color={x.course.subject.color} />
                <span className="min-w-0 flex-1">{x.course.subject.nama}</span>
                <span className="angka text-sm text-tinta-2">
                  Hadir {x.hadir}/{x.total}
                  {x.alpa ? <span className="text-merah"> · alpa {x.alpa}</span> : null}
                </span>
              </div>
            ))}
          </Sheet>
        </section>
      ) : null}

      {rows.length > 0 ? (
        <section>
          <SectionTitle>Riwayat</SectionTitle>
          <Sheet className="divide-y divide-garis">
            {rows.slice(0, 40).map((r) => (
              <div key={r.meeting_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                <span className="angka w-28 shrink-0 text-sm text-tinta-2">{formatDate(r.meeting.meeting_date)}</span>
                <span className="min-w-0 flex-1">
                  {r.course.subject.nama}
                  {r.meeting.topic ? <span className="text-tinta-2"> · {r.meeting.topic}</span> : null}
                  {r.note ? <span className="block text-sm text-tinta-2">{r.note}</span> : null}
                </span>
                <StatusChip tone={TONE[r.status]}>{ATTENDANCE_LABEL[r.status]}</StatusChip>
              </div>
            ))}
          </Sheet>
        </section>
      ) : null}
    </div>
  );
}
