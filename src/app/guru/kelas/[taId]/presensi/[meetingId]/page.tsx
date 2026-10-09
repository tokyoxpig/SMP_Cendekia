import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { BackLink } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { deleteMeeting, saveAttendance } from "@/app/guru/actions";
import { formatLongDate } from "@/lib/format";
import { AttendanceSheet } from "../attendance-sheet";
import type { AttendanceStatus, Meeting } from "@/lib/types";

export const metadata: Metadata = { title: "Isi presensi" };

export default async function MeetingPage({ params }: PageProps<"/guru/kelas/[taId]/presensi/[meetingId]">) {
  await requireRole("guru");
  const { taId, meetingId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("meetings").select("*").eq("id", meetingId).eq("ta_id", taId).maybeSingle();
  if (!data) notFound();
  const meeting = data as Meeting;
  const course = await getCourse(taId);
  const [roster, { data: att }] = await Promise.all([
    getClassRoster(course.class.id),
    supabase.from("attendance").select("student_id, status, note").eq("meeting_id", meetingId),
  ]);
  const initial: Record<string, AttendanceStatus> = {};
  const notes: Record<string, string> = {};
  for (const r of (att ?? []) as { student_id: string; status: AttendanceStatus; note: string | null }[]) {
    initial[r.student_id] = r.status;
    if (r.note) notes[r.student_id] = r.note;
  }

  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/presensi`}>Daftar pertemuan</BackLink>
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
        <ActionForm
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
