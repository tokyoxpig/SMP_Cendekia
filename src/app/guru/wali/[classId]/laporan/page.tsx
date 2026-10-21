import type { Metadata } from "next";
import { requireWaliClass } from "@/lib/data/homeroom";
import { ReportPanel } from "@/components/report-panel";

export const metadata: Metadata = { title: "Perwalian: laporan" };

// US-23, US-24: wali kelas membuat ringkasan laporan untuk kelas yang diwalikan
export default async function HomeroomReportPage({ params }: PageProps<"/guru/wali/[classId]/laporan">) {
  const { classId } = await params;
  const { kelas } = await requireWaliClass(classId);
  return <ReportPanel classId={classId} className={kelas.nama} downloadPath={`/guru/wali/${classId}/laporan/unduh`} />;
}
