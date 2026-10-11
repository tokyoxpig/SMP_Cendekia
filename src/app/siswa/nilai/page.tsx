import type { Metadata } from "next";
import { logActivity } from "@/lib/data/activity";
import { requireRole } from "@/lib/auth/dal";
import { getGradeCharts } from "@/lib/data/student";
import { PageHeader, SectionTitle } from "@/components/ui/misc";
import { Panel } from "@/components/ui/panel";
import { GradesView } from "@/components/student/grades-view";
import { KkmBars, ScoreTrend, SubjectRadar } from "@/components/charts/grade-charts";
import { KKM } from "@/lib/grades";

export const metadata: Metadata = { title: "Nilai" };

export default async function StudentGradesPage() {
  const viewer = await requireRole("siswa");
  await logActivity("buka_nilai");
  const { trends, subjects } = await getGradeCharts(viewer.id);
  const scored = subjects.filter((s) => s.final !== null);

  return (
    <>
      <PageHeader title="Nilai" />

      {trends.length || scored.length ? (
        <div className="mb-8 grid grid-cols-1 gap-6">
          <Panel title="Perkembangan nilai" description="Rata-rata nilai tugas dan kuis setiap minggu semester. Pilih mata pelajaran untuk melihat perkembangannya.">
            {trends.length ? <ScoreTrend trends={trends} kkm={KKM} /> : <p className="text-sm text-tinta-2">Belum ada nilai.</p>}
          </Panel>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel fill title="Kekuatan siswa" description="Makin jauh titik dari tengah, makin tinggi nilai akhirnya.">
              <SubjectRadar subjects={scored} />
            </Panel>
            <Panel fill title="Ketuntasan KKM" description={`Nilai akhir tiap mata pelajaran dibanding KKM ${KKM}.`}>
              <KkmBars subjects={scored} kkm={KKM} />
            </Panel>
          </div>
        </div>
      ) : null}

      <SectionTitle>Nilai akhir per mata pelajaran</SectionTitle>
      <GradesView studentId={viewer.id} linkItems />
    </>
  );
}
