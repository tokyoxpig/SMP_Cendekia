import type { Metadata } from "next";
import { requireWaliClass } from "@/lib/data/homeroom";
import { getHafalan } from "@/lib/data/tahfiz";
import { HafalanTable } from "@/components/hafalan-table";

export const metadata: Metadata = { title: "Perwalian: hafalan" };

// Wali kelas hanya membaca catatan hafalan (R-27)
export default async function HomeroomHafalanPage({ params }: PageProps<"/guru/wali/[classId]/hafalan">) {
  const { classId } = await params;
  await requireWaliClass(classId);
  const entries = await getHafalan(classId);
  return (
    <div className="grid gap-3">
      <p className="text-sm text-tinta-2">Dicatat oleh ustadz tahfiz kelas ini. Wali kelas hanya membaca.</p>
      <HafalanTable entries={entries} emptyText="Ustadz tahfiz belum mencatat setoran untuk kelas ini." />
    </div>
  );
}
