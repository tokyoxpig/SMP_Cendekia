import type { Metadata } from "next";
import { getHomeroomRecap, requireWaliClass } from "@/lib/data/homeroom";
import { addCount, emptyCount, hadirPercent, type AttendanceCount } from "@/lib/attendance";
import { Sheet } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Perwalian: presensi" };

function Cell({ c }: { c: AttendanceCount | undefined }) {
  if (!c?.total) return <span className="text-tinta-2">-</span>;
  return (
    <span className="grid">
      <span className="font-medium">{hadirPercent(c)}%</span>
      <span className="text-[0.75rem] text-tinta-2">
        S{c.sakit} I{c.izin} A{c.alpa}
      </span>
    </span>
  );
}

// US-20 / US-11: rekap presensi lintas mapel di kelas yang diwalikan. Baca saja.
export default async function HomeroomAttendancePage({ params }: PageProps<"/guru/wali/[classId]/presensi">) {
  const { classId } = await params;
  await requireWaliClass(classId);
  const { students, subjects, attendance } = await getHomeroomRecap(classId);

  if (!students.length || !subjects.length) {
    return <p className="text-tinta-2">{students.length ? "Belum ada mata pelajaran di kelas ini." : "Belum ada siswa di kelas ini."}</p>;
  }

  const totalOf = (studentId: string) => {
    const sum = emptyCount();
    for (const s of subjects) {
      const c = attendance.get(`${studentId}:${s.taId}`);
      if (c) addCount(sum, c);
    }
    return sum;
  };

  return (
    <div className="grid gap-3">
      <p className="max-w-[75ch] text-sm text-tinta-2">
        Persentase = Hadir dibagi jumlah pertemuan yang sudah diisi guru pengampu. S = sakit, I = izin, A = alpa. Presensi diubah oleh guru
        pengampu masing-masing.
      </p>
      <Sheet className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-left">
          <caption className="sr-only">Rekap presensi semua mata pelajaran</caption>
          <thead className="text-sm">
            <tr className="border-b border-garis">
              <th scope="col" className="sticky left-0 z-10 bg-lembar px-4 py-2.5 font-medium text-tinta-2">
                Nama
              </th>
              {subjects.map((s) => (
                <th key={s.taId} scope="col" className="px-3 py-2.5 text-center font-semibold" title={s.subject.nama}>
                  {s.subject.kode}
                </th>
              ))}
              <th scope="col" className="border-l border-garis px-4 py-2.5 text-center font-semibold">
                Semua mapel
              </th>
            </tr>
          </thead>
          <tbody className="angka divide-y divide-garis">
            {students.map((st) => (
              <tr key={st.id}>
                <th scope="row" className="sticky left-0 z-10 max-w-52 truncate bg-lembar px-4 py-2.5 text-left font-normal">
                  {st.full_name}
                </th>
                {subjects.map((s) => (
                  <td key={s.taId} className="px-3 py-2.5 text-center">
                    <Cell c={attendance.get(`${st.id}:${s.taId}`)} />
                  </td>
                ))}
                <td className="border-l border-garis px-4 py-2.5 text-center">
                  <Cell c={totalOf(st.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Sheet>
    </div>
  );
}
