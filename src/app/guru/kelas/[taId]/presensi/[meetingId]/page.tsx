import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { BackLink } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { FormMessage } from "@/components/ui/form-message";
import { deleteMeeting, saveAttendance } from "@/app/guru/actions";
import { formatLongDate } from "@/lib/format";
import { AttendanceSheet } from "../attendance-sheet";
import type { AttendanceStatus, Meeting } from "@/lib/types";

export const metadata: Metadata = { title: "Isi presensi" };

// Koreksi presensi satu pertemuan; koreksi tercatat di log (ID siswa dan status)
export default async function MeetingPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/presensi/[meetingId]">) {
  await requireRole("guru");
  const { taId, meetingId } = await params;
  const saved = Boolean((await searchParams).tersimpan);
  const [data] = await db((tx) => tx.meetings.findMany({ where: { id: meetingId, ta_id: taId } }));
  if (!data) notFound();
  const meeting = data as Meeting;
  const course = await getCourse(taId);
  const [roster, att] = await Promise.all([
    getClassRoster(course.class.id),
    db((tx) => tx.attendance.findMany({ where: { meeting_id: meetingId }, select: { student_id: true, status: true, note: true } })),
  ]);
  const initial: Record<string, AttendanceStatus> = {};
  const notes: Record<string, string> = {};
  for (const r of att as { student_id: string; status: AttendanceStatus; note: string | null }[]) {
    initial[r.student_id] = r.status;
    if (r.note) notes[r.student_id] = r.note;
  }

  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/presensi`}>Daftar pertemuan</BackLink>
      {saved ? <FormMessage state={{ success: "Presensi tersimpan. Koreksi bisa dilakukan di halaman ini." }} /> : null}
      <div>
        <h2 className="font-display text-xl font-bold">Pertemuan {meeting.number}</h2>
        <p className="text-tinta-2">{formatLongDate(`${meeting.meeting_date}T12:00:00+07:00`)}</p>
      </div>
      {roster.length === 0 ? (
        <p className="text-tinta-2">Belum ada siswa di kelas ini.</p>
      ) : (
        <AttendanceSheet
          students={roster}
          initial={initial}
          initialNotes={notes}
          topic={meeting.topic ?? ""}
          action={saveAttendance.bind(null, meetingId)}
        />
      )}
      {Object.keys(initial).length === 0 ? (
        <ActionForm toast
          action={deleteMeeting.bind(null, taId, meetingId)}
          submitLabel="Hapus pertemuan ini"
          submitVariant="polos"
          submitSize="sm"
          confirmText="Hapus pertemuan yang belum berisi presensi ini?"
        />
      ) : null}
    </section>
  );
}
