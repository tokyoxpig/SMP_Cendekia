import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui/misc";
import { AttendanceView } from "@/components/student/attendance-view";
import { ChildSwitcher, NoChild, resolveChild } from "../child";

export const metadata: Metadata = { title: "Presensi anak" };

export default async function ParentAttendancePage({ searchParams }: PageProps<"/ortu/presensi">) {
  const viewer = await requireRole("ortu");
  const { children, child } = await resolveChild(viewer.id, await searchParams);
  return (
    <>
      <PageHeader title="Presensi" description={child ? `Kehadiran ${child.full_name} di setiap pertemuan.` : undefined} />
      {child ? (
        <>
          <ChildSwitcher kids={children} activeId={child.id} basePath="/ortu/presensi" />
          <AttendanceView studentId={child.id} />
        </>
      ) : (
        <NoChild />
      )}
    </>
  );
}
