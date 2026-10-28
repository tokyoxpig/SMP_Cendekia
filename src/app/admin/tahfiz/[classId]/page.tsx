import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { getActiveClass } from "@/lib/data/homeroom";
import { getHafalan, getTahfizAssignments } from "@/lib/data/tahfiz";
import { BackLink, PageHeader } from "@/components/ui/misc";
import { HafalanTable } from "@/components/hafalan-table";

export const metadata: Metadata = { title: "Catatan hafalan" };

// Admin hanya membaca catatan hafalan (R-27)
export default async function AdminHafalanPage({ params }: PageProps<"/admin/tahfiz/[classId]">) {
  await requireRole("admin");
  const { classId } = await params;
  const kelas = await getActiveClass(classId);
  if (!kelas) notFound();
  const [entries, assigned] = await Promise.all([getHafalan(classId), getTahfizAssignments([classId])]);
  const ustadz = (assigned.get(classId) ?? []).map((u) => u.name).join(", ");

  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/tahfiz">Tahfiz</BackLink>}
        title={`Hafalan ${kelas.nama}`}
        description={`Ustadz: ${ustadz || "belum ditugaskan"}. Hanya ustadz pencatat yang bisa mengubah entrinya.`}
      />
      <HafalanTable entries={entries} />
    </>
  );
}
