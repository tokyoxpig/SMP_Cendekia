import type { Metadata } from "next";
import { logActivity } from "@/lib/data/activity";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui/misc";
import { AttendanceView } from "@/components/student/attendance-view";

export const metadata: Metadata = { title: "Presensi" };

export default async function StudentAttendancePage() {
  const viewer = await requireRole("siswa");
  await logActivity("buka_presensi");
  return (
    <>
      <PageHeader title="Presensi" />
      <AttendanceView studentId={viewer.id} />
    </>
  );
}
