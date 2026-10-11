import type { Metadata } from "next";
import { ChartLineUp, ChalkboardTeacher } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getCourses } from "@/lib/data/queries";
import { getClassAnalytics } from "@/lib/data/gradebook";
import { EmptyState } from "@/components/ui/misc";
import { PageTitle } from "@/components/emas/page-title";
import { Block } from "@/components/emas/block";
import { FilterMenu } from "@/components/emas/filter-menu";
import { StatCard } from "@/components/emas/stat-card";
import { GradebookTable } from "@/components/gradebook-table";
import { ClassRadar, ClassTrend, PassDonut, type ClassSeries } from "@/components/charts/compare-charts";
import { KKM } from "@/lib/grades";
import { formatScore } from "@/lib/format";
import type { Course } from "@/lib/types";

export const metadata: Metadata = { title: "Nilai" };

const crumbs = [{ href: "/guru", label: "Beranda" }, { label: "Nilai" }];

// Dashboard nilai: ringkasan kelas terpilih, perbandingan antarkelas, lalu buku nilai
export default async function TeacherGradesPage({ searchParams }: PageProps<"/guru/nilai">) {
  const viewer = await requireRole("guru");
  const sp = await searchParams;
  const courses = (await getCourses()).filter((c) => c.teacher_id === viewer.id);

  if (courses.length === 0) {
    return (
      <>
        <PageTitle icon={<ChartLineUp aria-hidden weight="fill" />} title="Nilai" crumbs={crumbs} />
        <EmptyState icon={<ChalkboardTeacher />} title="Belum ada kelas yang diampu">
          Nilai muncul setelah admin sekolah menetapkan Anda sebagai guru pengampu.
        </EmptyState>
      </>
    );
  }

  const selected = courses.find((c) => c.id === sp.kelas) ?? courses[0];
  const all = await Promise.all(courses.map((c) => getClassAnalytics(c.id)));
  const data = all[courses.indexOf(selected)];
  const name = (c: Course) => `${c.subject.nama} ${c.class.nama}`;

  // Kelas terpilih: jumlah siswa, rata-rata nilai akhir, ketuntasan KKM
  const finals = data.students.map((s) => s.metrics.akhir);
  const passed = finals.filter((v) => v !== null && v >= KKM).length;
  const failed = finals.filter((v) => v !== null && v < KKM).length;
  const pending = finals.filter((v) => v === null).length;

  // Perbandingan antarkelas: minggu disamakan untuk semua kelas
  const weeks = [...new Set(all.flatMap((a) => a.classWeekly.map((w) => w.week)))].sort((a, b) => a - b);
  const classes: ClassSeries[] = all.map((a, i) => {
    const byWeek = new Map(a.classWeekly.map((w) => [w.week, w.value]));
    return { id: courses[i].id, name: name(courses[i]), weekly: weeks.map((w) => byWeek.get(w) ?? null), metrics: a.average.metrics };
  });

  return (
    <>
      <PageTitle icon={<ChartLineUp aria-hidden weight="fill" />} title="Nilai" crumbs={crumbs} />

      <div className="grid gap-5">
        {/* Tiga kartu angka sama lebar (total selebar grafik di bawah), pilihan kelas kecil di kanan */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
          <StatCard label="Jumlah siswa" value={String(data.students.length)} />
          <StatCard label="Rata-rata nilai akhir" value={formatScore(data.average.metrics.akhir)} />
          <StatCard label={`Tidak lulus KKM ${KKM}`} value={String(failed)} tone={failed ? "merah" : undefined} />
          <div className="flex items-start justify-end sm:col-span-3 lg:col-span-1">
            <FilterMenu
              label="Kelas"
              value={selected.id}
              align="right"
              options={courses.map((c) => ({ value: c.id, label: `${c.subject.kode} ${c.class.nama}`, href: `/guru/nilai?kelas=${c.id}` }))}
            />
          </div>
        </div>

        <Block title="Perkembangan nilai" description="Rata-rata nilai tugas dan kuis tiap kelas per minggu semester. Klik nama kelas untuk menyembunyikan garisnya.">
          <ClassTrend weeks={weeks} classes={classes} kkm={KKM} />
        </Block>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Block fill title="Ketuntasan KKM" description={`Siswa ${name(selected)} yang nilai akhirnya sudah mencapai KKM ${KKM}.`}>
            <PassDonut passed={passed} failed={failed} pending={pending} kkm={KKM} />
          </Block>
          <Block title="Statistik utama" description="Perbandingan rata-rata tiap kelas pada lima aspek.">
            <ClassRadar classes={classes} />
          </Block>
        </div>

        <Block title={`Buku nilai ${name(selected)}`}>
          <GradebookTable taId={selected.id} course={data.course} columns={data.columns} rows={data.rows} />
        </Block>
      </div>
    </>
  );
}
