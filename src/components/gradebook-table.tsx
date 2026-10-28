import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { Sheet } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { formatScore } from "@/lib/format";
import { hadirPercent } from "@/lib/attendance";
import type { getGradebook } from "@/lib/data/gradebook";

// Buku nilai satu kelas-mapel: siswa x tugas/kuis, lalu rata-rata tugas, kuis, dan rata-rata semuanya
type Book = Awaited<ReturnType<typeof getGradebook>>;

export function GradebookTable({ taId, course, columns, rows }: { taId: string } & Book) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[65ch] text-sm text-tinta-2">
          Rata-rata = rata-rata biasa semua tugas dan kuis yang sudah dinilai, tanpa bobot. Tugas yang lewat tenggat tanpa
          pengumpulan dan kuis yang sudah ditutup tanpa dikerjakan dihitung 0; siswa yang dibebaskan atau masuk kelas setelah
          tenggat tidak dihitung. Hadir = persentase kehadiran. <strong className="text-tinta">Rekap ini indikatif, bukan nilai rapor.</strong>
        </p>
        {/* Unduhan biasa (bukan navigasi), jadi memakai <a> */}
        <a href={`/guru/kelas/${taId}/nilai/unduh`} className={buttonClass("kedua", "sm")} download>
          <DownloadSimple aria-hidden /> Unduh CSV
        </a>
      </div>

      {rows.length === 0 ? (
        <p className="text-tinta-2">Belum ada siswa di kelas ini.</p>
      ) : (
        <Sheet className="overflow-x-auto">
          {/* HP: satu kartu per siswa, nilai tiap item bisa dibuka (T-08) */}
          <ul className="divide-y divide-garis md:hidden">
            {rows.map((row) => (
              <li key={row.student.id} className="grid gap-1.5 px-4 py-3">
                <p className="font-medium">{row.student.full_name}</p>
                <p className="angka flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-tinta-2">
                  <span>Tugas {formatScore(row.recap?.nilai_tugas)}</span>
                  <span>Kuis {formatScore(row.recap?.nilai_kuis)}</span>
                  <span className="font-semibold text-tinta">Rata-rata {formatScore(row.recap?.rata_rata)}</span>
                  <span>Hadir {row.presence?.total ? `${hadirPercent(row.presence)}%` : "-"}</span>
                </p>
                {columns.length ? (
                  <details className="group">
                    <summary className="min-h-11 cursor-pointer list-none py-2 text-sm font-medium text-biru [&::-webkit-details-marker]:hidden">
                      Nilai tiap item ({columns.length})
                    </summary>
                    <ul className="grid gap-1 pb-1 text-sm">
                      {columns.map((c, i) => {
                        const cell = row.cells[i];
                        return (
                          <li key={c.id} className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0 truncate text-tinta-2">
                              {c.kind === "tugas" ? "Tugas" : "Kuis"}: {c.title}
                            </span>
                            <span className="angka shrink-0">
                              {cell.state === "nilai"
                                ? formatScore(cell.value)
                                : cell.state === "terlambat"
                                  ? `${formatScore(cell.value)}*`
                                  : cell.state === "belum-dinilai"
                                    ? "?"
                                    : cell.state === "dibebaskan"
                                      ? "bebas"
                                      : "-"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
          <table className="hidden w-full min-w-max border-collapse text-left md:table">
            <caption className="sr-only">Buku nilai {course.subject.nama} kelas {course.class.nama}</caption>
            <thead className="text-sm">
              <tr className="border-b border-garis">
                <th scope="col" className="sticky left-0 z-10 bg-lembar px-4 py-2.5 font-medium text-tinta-2">
                  Nama
                </th>
                {columns.map((c) => (
                  <th key={c.id} scope="col" className="max-w-36 px-3 py-2.5 align-bottom font-medium">
                    <span className="block text-[0.75rem] uppercase tracking-wide text-tinta-2">{c.kind}</span>
                    <span className="line-clamp-2 font-normal" title={c.title}>
                      {c.title}
                    </span>
                  </th>
                ))}
                <th scope="col" className="px-3 py-2.5 text-right font-medium text-tinta-2">Tugas</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium text-tinta-2">Kuis</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Rata-rata</th>
                <th scope="col" className="border-l border-garis px-3 py-2.5 text-right font-medium text-tinta-2">Hadir</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium text-tinta-2" title="Sakit / Izin / Alpa">S/I/A</th>
              </tr>
            </thead>
            <tbody className="angka divide-y divide-garis">
              {rows.map((row) => (
                <tr key={row.student.id}>
                  <th scope="row" className="sticky left-0 z-10 max-w-52 truncate bg-lembar px-4 py-2.5 font-normal">
                    {row.student.full_name}
                  </th>
                  {row.cells.map((cell, i) => (
                    <td key={columns[i].id} className="px-3 py-2.5 text-center">
                      {cell.state === "nilai" ? (
                        formatScore(cell.value)
                      ) : cell.state === "terlambat" ? (
                        <span className="text-merah" title="Dikumpulkan terlambat">
                          {formatScore(cell.value)}*
                        </span>
                      ) : cell.state === "dibebaskan" ? (
                        <span className="text-sm text-tinta-2" title="Dibebaskan, tidak dihitung">
                          bebas
                        </span>
                      ) : cell.state === "belum-dinilai" ? (
                        <span className="rounded bg-stabilo-muda px-1.5 text-sm" title="Belum dinilai">
                          ?
                        </span>
                      ) : (
                        <span className="text-tinta-2" title="Belum mengumpulkan">
                          -
                        </span>
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right text-tinta-2">{formatScore(row.recap?.nilai_tugas)}</td>
                  <td className="px-3 py-2.5 text-right text-tinta-2">{formatScore(row.recap?.nilai_kuis)}</td>
                  <td className="px-3 py-2.5 text-right font-display font-bold">{formatScore(row.recap?.rata_rata)}</td>
                  <td className="border-l border-garis px-3 py-2.5 text-right">
                    {row.presence?.total ? `${hadirPercent(row.presence)}%` : "-"}
                  </td>
                  <td className="px-4 py-2.5 text-right text-tinta-2">
                    {row.presence?.total ? `${row.presence.sakit}/${row.presence.izin}/${row.presence.alpa}` : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Sheet>
      )}
      <p className="text-sm text-tinta-2">
        Tanda <span className="text-merah">*</span> dikumpulkan terlambat, <span className="rounded bg-stabilo-muda px-1">?</span> belum
        dinilai, - belum mengumpulkan, &quot;bebas&quot; dibebaskan.
      </p>
    </div>
  );
}
