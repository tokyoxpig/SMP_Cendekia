import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Stabilo } from "@/components/ui/misc";
import { formatRelative } from "@/lib/format";
import type { GradingRow } from "@/lib/data/teacher";

// Daftar pekerjaan siswa yang menunggu nilai. Tiap baris: garis warna mapel, judul,
// kelas dan jenis, sudah berapa lama menunggu, jumlah yang belum dinilai (angka besar),
// dan tombol langsung ke halaman penilaian.
// `titleHref` mengatur ke mana judul mengarah (beranda: tab Perlu dinilai kelasnya).

const DAY = 24 * 3600_000;

export function GradingList({
  rows,
  now,
  showCourse = true,
  titleHref = (r) => r.href,
}: {
  rows: GradingRow[];
  now: Date;
  showCourse?: boolean;
  titleHref?: (row: GradingRow) => string;
}) {
  return (
    <ul className="divide-y divide-garis">
      {rows.map((r) => {
        const waitedDays = r.oldest ? Math.floor((now.getTime() - new Date(r.oldest).getTime()) / DAY) : 0;
        const waited = r.oldest ? `paling lama masuk ${formatRelative(r.oldest, now)}` : null;
        return (
          <li
            key={`${r.kind}-${r.id}`}
            className="grid grid-cols-[0.25rem_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-3 py-4 sm:grid-cols-[0.25rem_minmax(0,1fr)_auto_auto]"
          >
            <span aria-hidden className="h-full min-h-12 rounded-full" style={{ background: `var(--mapel-${r.course.subject.color})` }} />
            <div className="grid min-w-0 gap-0.5">
              <Link href={titleHref(r)} className="justify-self-start font-bold leading-snug text-tinta hover:text-biru hover:underline">
                {r.title}
              </Link>
              <p className="text-[0.875rem] text-tinta-2">
                {showCourse ? `${r.course.subject.nama} ${r.course.class.nama} · ` : ""}
                {r.kind === "tugas" ? "Tugas" : "Esai kuis"} · {r.submitted} {r.kind === "tugas" ? "pengumpulan" : "pengerjaan"}
              </p>
              {waited ? <p className="angka text-[0.875rem] text-tinta-2">{waitedDays >= 3 ? <Stabilo>{waited}</Stabilo> : waited}</p> : null}
            </div>
            <p className="grid justify-items-end text-right leading-tight">
              <span className="angka text-[1.75rem] font-black leading-none text-tinta">{r.pending}</span>
              <span className="text-[0.8125rem] text-tinta-2">belum dinilai</span>
            </p>
            <Link href={r.href} className={buttonClass("utama", "sm", "col-span-2 col-start-2 w-full sm:col-span-1 sm:col-start-auto sm:w-auto")}>
              Nilai sekarang
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
