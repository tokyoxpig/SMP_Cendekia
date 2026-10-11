import Link from "next/link";
import { ClipboardText, Exam } from "@phosphor-icons/react/dist/ssr";
import { buttonClass } from "@/components/ui/button";
import { Stabilo } from "@/components/ui/misc";
import { formatRelative } from "@/lib/format";
import type { GradingRow } from "@/lib/data/teacher";

// Daftar pekerjaan siswa yang menunggu nilai. Tiap baris: judul, kelas, jumlah yang
// menunggu, sudah berapa lama, dan tombol langsung ke halaman penilaian.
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
    <ul className="divide-y divide-garis border-y border-garis">
      {rows.map((r) => {
        const Icon = r.kind === "tugas" ? ClipboardText : Exam;
        const waitedDays = r.oldest ? Math.floor((now.getTime() - new Date(r.oldest).getTime()) / DAY) : 0;
        const waited = r.oldest ? `paling lama masuk ${formatRelative(r.oldest, now)}` : null;
        return (
          <li key={`${r.kind}-${r.id}`} className="grid gap-1.5 py-4">
            <Link href={titleHref(r)} className="justify-self-start font-semibold text-tinta hover:underline">
              {r.title}
            </Link>
            <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[2rem_minmax(0,1fr)_auto]">
              <span aria-hidden className="grid size-8 place-items-center rounded-md border border-garis text-tinta-2">
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 text-sm">
                {showCourse ? (
                  <span className="font-medium text-tinta">
                    {r.course.subject.nama} {r.course.class.nama}
                    <span className="font-normal text-tinta-2"> · </span>
                  </span>
                ) : null}
                <span className="text-tinta-2">{r.kind === "tugas" ? "Tugas" : "Esai kuis"}</span>
                <span className="angka block text-tinta-2">
                  <strong className="text-tinta">{r.pending}</strong> belum dinilai dari {r.submitted} {r.kind === "tugas" ? "pengumpulan" : "pengerjaan"}
                  {waited ? <> · {waitedDays >= 3 ? <Stabilo>{waited}</Stabilo> : waited}</> : null}
                </span>
              </span>
              <Link
                href={r.href}
                className={buttonClass("kedua", "sm", "col-span-2 w-full text-[0.75rem] uppercase tracking-wide sm:col-span-1 sm:w-auto")}
              >
                Nilai sekarang
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
