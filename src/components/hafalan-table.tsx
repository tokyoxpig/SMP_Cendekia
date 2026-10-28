import type { ReactNode } from "react";
import { BookOpenText } from "@phosphor-icons/react/dist/ssr";
import { EmptyState, Sheet } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { JENIS_HAFALAN, describeAyat, type HafalanEntry } from "@/lib/tahfiz";

// Daftar entri hafalan. Di HP tampil sebagai kartu, di layar lebar sebagai tabel (TR-14).
// actions: tombol ubah/hapus, hanya diisi untuk entri milik ustadz yang membuka.
export function HafalanTable({
  entries,
  showStudent = true,
  actions,
  emptyText = "Belum ada catatan hafalan.",
}: {
  entries: HafalanEntry[];
  showStudent?: boolean;
  actions?: (entry: HafalanEntry) => ReactNode;
  emptyText?: string;
}) {
  if (entries.length === 0) {
    return (
      <EmptyState icon={<BookOpenText />} title="Belum ada catatan">
        {emptyText}
      </EmptyState>
    );
  }
  return (
    <Sheet className="overflow-hidden">
      <ul className="divide-y divide-garis md:hidden">
        {entries.map((e) => (
          <li key={e.id} className="grid gap-1 px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{showStudent ? e.studentName : describeAyat(e)}</span>
              <span className="angka shrink-0 text-sm text-tinta-2">{formatDate(e.tanggal)}</span>
            </div>
            <p className="text-sm text-tinta-2">
              {JENIS_HAFALAN[e.jenis]}
              {showStudent ? ` · ${describeAyat(e)}` : ""} · {e.predikat}
            </p>
            {e.catatan ? <p className="text-sm">{e.catatan}</p> : null}
            <p className="text-[0.8125rem] text-tinta-2">Dicatat {e.ustadzName ?? "-"}</p>
            {actions ? <div className="mt-1 flex flex-wrap gap-2">{actions(e)}</div> : null}
          </li>
        ))}
      </ul>
      <table className="hidden w-full border-collapse text-left md:table">
        <thead className="text-sm text-tinta-2">
          <tr className="border-b border-garis">
            <th scope="col" className="px-4 py-2.5 font-medium">Tanggal</th>
            {showStudent ? <th scope="col" className="px-3 py-2.5 font-medium">Siswa</th> : null}
            <th scope="col" className="px-3 py-2.5 font-medium">Jenis</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Surah dan ayat</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Predikat</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Catatan</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Ustadz</th>
            {actions ? <th scope="col" className="px-4 py-2.5"><span className="sr-only">Aksi</span></th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {entries.map((e) => (
            <tr key={e.id} className="align-top">
              <td className="angka whitespace-nowrap px-4 py-2.5">{formatDate(e.tanggal)}</td>
              {showStudent ? <td className="px-3 py-2.5">{e.studentName}</td> : null}
              <td className="whitespace-nowrap px-3 py-2.5">{JENIS_HAFALAN[e.jenis]}</td>
              <td className="px-3 py-2.5">{describeAyat(e)}</td>
              <td className="whitespace-nowrap px-3 py-2.5">{e.predikat}</td>
              <td className="max-w-64 px-3 py-2.5 text-tinta-2">{e.catatan ?? "-"}</td>
              <td className="px-3 py-2.5 text-tinta-2">{e.ustadzName ?? "-"}</td>
              {actions ? (
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-2">{actions(e)}</div>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}
