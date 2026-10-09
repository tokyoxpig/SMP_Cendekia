import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui/misc";
import { AttendanceView } from "@/components/student/attendance-view";

export const metadata: Metadata = { title: "Presensi" };

export default async function StudentAttendancePage() {
  const viewer = await requireRole("siswa");
  return (
    <>
      <PageHeader title="Presensi" description="Rekap kehadiranmu yang dicatat guru di setiap pertemuan." />
      <AttendanceView studentId={viewer.id} />
    </>
  );
}
