import type { Metadata } from "next";
import { logActivity } from "@/lib/data/activity";
import { requireRole } from "@/lib/auth/dal";
import { getGradeCharts } from "@/lib/data/student";
import { PageHeader, SectionTitle } from "@/components/ui/misc";
import { Panel } from "@/components/ui/panel";
import { GradesView } from "@/components/student/grades-view";
import { ScoreTrend, SubjectRadar } from "@/components/charts/grade-charts";

export const metadata: Metadata = { title: "Nilai" };

export default async function StudentGradesPage() {
  const viewer = await requireRole("siswa");
  await logActivity("buka_nilai");
  const { trends, subjects } = await getGradeCharts(viewer.id);
  const scored = subjects.filter((s) => s.rata !== null);

  // Urutan: jawaban utama dulu (nilai tiap mapel, dengan batang rata-rata di tiap baris),
  // grafik sesudahnya. Grafik hanya tampil bila datanya cukup untuk dibaca.
  // Garis baru bermakna bila ada nilai di minimal 3 minggu
  const trendWeeks = (trends[0]?.weeks ?? []).filter((w) => w.tugasN + w.kuisN > 0).length;
  return (
    <>
      <PageHeader title="Nilai" description="Rekap indikatif dari tugas dan kuis, tanpa bobot. Bukan nilai rapor." />

      <SectionTitle>Nilai per mata pelajaran</SectionTitle>
      <GradesView studentId={viewer.id} linkItems />

      {trendWeeks >= 3 || scored.length >= 3 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {trendWeeks >= 3 ? (
            <Panel fill title="Perkembangan nilai" description="Rata-rata nilai tugas dan kuis setiap minggu semester.">
              <ScoreTrend trends={trends} />
            </Panel>
          ) : null}
          {scored.length >= 3 ? (
            <Panel fill title="Kekuatan per mata pelajaran" description="Makin jauh titik dari tengah, makin tinggi rata-ratanya.">
              <SubjectRadar subjects={scored} />
            </Panel>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
