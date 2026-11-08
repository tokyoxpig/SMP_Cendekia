import type { Metadata } from "next";
import { getHomeroomRecap, requireWaliClass } from "@/lib/data/homeroom";
import { Sheet } from "@/components/ui/misc";
import { formatScore } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";
import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";

export const metadata: Metadata = { title: "Perwalian: nilai" };

// US-20: rata-rata tugas dan kuis tiap mapel di kelas yang diwalikan. Baca saja.
// Tanpa bobot dan tanpa nilai akhir (R-24). Nilai yang disembunyikan guru tetap
// terlihat oleh wali kelas (R-18).
export default async function HomeroomGradesPage({ params }: PageProps<"/guru/wali/[classId]/nilai">) {
  const { classId } = await params;
  await requireWaliClass(classId);
  const { students, subjects, grades } = await getHomeroomRecap(classId);

  if (!students.length || !subjects.length) {
    return <p className="text-tinta-2">{students.length ? "Belum ada mata pelajaran di kelas ini." : "Belum ada siswa di kelas ini."}</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
      <p className="max-w-[75ch] text-sm text-tinta-2">
        T = rata-rata tugas, K = rata-rata kuis, dihitung dari item yang sudah dinilai. Tugas lewat tenggat tanpa pengumpulan dan kuis
        tutup tanpa dikerjakan dihitung 0. Rekap ini indikatif, bukan nilai rapor. Anda hanya bisa membaca; nilai diubah oleh guru pengampu.
      </p>
        {/* Unduhan biasa (bukan navigasi), jadi memakai <a> */}
        <a href={`/guru/wali/${classId}/nilai/unduh`} className={buttonClass("kedua", "sm")} download>
          <DownloadSimple aria-hidden /> Unduh CSV semua mapel
        </a>
      </div>
      <Sheet className="overflow-x-auto">
        {/* HP: kartu per siswa berisi nilai tiap mapel (T-08) */}
        <ul className="divide-y divide-garis md:hidden">
          {students.map((st) => (
            <li key={st.id} className="grid gap-1.5 px-4 py-3">
              <p className="font-medium">{st.full_name}</p>
              <ul className="angka grid gap-0.5 text-sm">
                {subjects.map((s) => {
                  const g = grades.get(`${st.id}:${s.taId}`);
                  return (
                    <li key={s.taId} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-tinta-2">{s.subject.nama}</span>
                      <span className="shrink-0">
                        T {formatScore(g?.nilai_tugas)} · K {formatScore(g?.nilai_kuis)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <table className="hidden w-full min-w-max border-collapse text-left md:table">
          <caption className="sr-only">Rekap nilai semua mata pelajaran</caption>
          <thead className="text-sm">
            <tr className="border-b border-garis">
              <th scope="col" rowSpan={2} className="sticky left-0 z-10 bg-lembar px-4 py-2.5 align-bottom font-medium text-tinta-2">
                Nama
              </th>
              {subjects.map((s) => (
                <th key={s.taId} scope="colgroup" colSpan={2} className="border-l border-garis px-3 pt-2.5 text-center font-semibold" title={s.teacherName}>
                  {s.subject.kode}
                  <span className="block text-[0.75rem] font-normal text-tinta-2">{s.teacherName}</span>
                </th>
              ))}
            </tr>
            <tr className="border-b border-garis text-[0.75rem] text-tinta-2">
              {subjects.flatMap((s) => [
                <th key={`${s.taId}-t`} scope="col" className="border-l border-garis px-3 py-1.5 text-center font-medium">T</th>,
                <th key={`${s.taId}-k`} scope="col" className="px-3 py-1.5 text-center font-medium">K</th>,
              ])}
            </tr>
          </thead>
          <tbody className="angka divide-y divide-garis">
            {students.map((st) => (
              <tr key={st.id}>
                <th scope="row" className="sticky left-0 z-10 max-w-52 truncate bg-lembar px-4 py-2.5 text-left font-normal">
                  {st.full_name}
                </th>
                {subjects.flatMap((s) => {
                  const g = grades.get(`${st.id}:${s.taId}`);
                  return [
                    <td key={`${s.taId}-t`} className="border-l border-garis px-3 py-2.5 text-center">{formatScore(g?.nilai_tugas)}</td>,
                    <td key={`${s.taId}-k`} className="px-3 py-2.5 text-center">{formatScore(g?.nilai_kuis)}</td>,
                  ];
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Sheet>
    </div>
  );
}
