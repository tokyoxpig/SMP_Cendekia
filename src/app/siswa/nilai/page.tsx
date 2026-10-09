import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui/misc";
import { GradesView } from "@/components/student/grades-view";

export const metadata: Metadata = { title: "Nilai" };

export default async function StudentGradesPage() {
  const viewer = await requireRole("siswa");
  return (
    <>
      <PageHeader title="Nilai" description="Nilai tugas dan kuis per mata pelajaran. Ketuk mapel untuk melihat rinciannya." />
      <GradesView studentId={viewer.id} linkItems />
    </>
  );
}
