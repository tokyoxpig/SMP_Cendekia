import type { ReactNode } from "react";
import Link from "next/link";
import { CaretDown, ChartBar } from "@phosphor-icons/react/dist/ssr";
import { getStudentGrades } from "@/lib/data/student";
import { EmptyState, Sheet } from "@/components/ui/misc";
import { formatScore } from "@/lib/format";
import { isLate } from "@/lib/types";

// Rekap nilai satu siswa: per mapel tampil rata-rata; dibuka -> rata-rata tugas
// dan rata-rata kuis; masing-masing dibuka lagi -> daftar tugas/kuis dan nilainya.
// Tampilan berupa daftar bergaris (bukan kartu membulat), seperti Linimasa.
// Mapel memakai <details name="..."> (akordeon eksklusif): membuka satu mapel
// otomatis menutup mapel lain, jadi yang sudah tergulir jauh tidak tertinggal terbuka.

type Item = { id: string; title: string; score: number | null; note?: string; href?: string };

function Caret({ className }: { className: string }) {
  return <CaretDown aria-hidden className={`size-4 shrink-0 text-tinta-2 transition-transform duration-150 group-hover/baris:text-biru ${className}`} />;
}

function AverageRow({ kind, average, items }: { kind: "tugas" | "kuis"; average: number | null | undefined; items: Item[] }) {
  const label = kind === "tugas" ? "Tugas" : "Kuis";
  return (
    <details className="group/rata">
      <summary className="group/baris flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-lembar [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-medium group-hover/baris:text-biru">Rata-rata {label.toLowerCase()}</span>
          <span className="angka text-[0.8125rem] text-tinta-2">{items.length ? `${items.length} ${label.toLowerCase()}` : `Belum ada ${label.toLowerCase()} yang dinilai`}</span>
        </span>
        <span className="angka font-display text-lg font-bold">{formatScore(average)}</span>
        <Caret className="group-open/rata:rotate-180" />
      </summary>
      {items.length ? (
        <ul className="mx-4 mb-2 divide-y divide-garis border-y border-garis pr-7">
          {items.map((item) => (
            <li key={item.id} className="flex items-baseline gap-3 py-2.5 text-sm">
              <span className="w-12 shrink-0 text-tinta-2">{label}</span>
              {item.href ? (
                <Link href={item.href} className="min-w-0 flex-1 hover:text-biru hover:underline">
                  {item.title}
                </Link>
              ) : (
                <span className="min-w-0 flex-1">{item.title}</span>
              )}
              {item.note ? <span className="text-merah">{item.note}</span> : null}
              <span className="angka w-10 text-right font-semibold">{formatScore(item.score)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </details>
  );
}

function CourseRow({
  name,
  summary,
  average,
  value,
  children,
}: {
  name: string;
  summary: string;
  average: ReactNode;
  /** Rata-rata 0-100 untuk batang kecil di bawah nama; null bila belum ada nilai */
  value: number | null;
  children: ReactNode;
}) {
  return (
    <details name="nilai-mapel" className="group/mapel">
      <summary className="group/baris flex min-h-16 cursor-pointer list-none items-center gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-biru-muda group-open/mapel:bg-biru-muda/60 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-tinta group-hover/baris:text-biru group-open/mapel:text-biru">{name}</span>
          <span className="angka text-sm text-tinta-2">{value === null ? "Belum ada nilai" : summary}</span>
          {value !== null ? (
            <span aria-hidden className="mt-2 block h-1.5 max-w-64 overflow-hidden rounded-full bg-lembar-3">
              <span className="block h-full rounded-full bg-biru" style={{ width: `${Math.max(Math.min(value, 100), 1)}%` }} />
            </span>
          ) : null}
        </span>
        <span className="grid justify-items-end leading-tight">
          <span className={value === null ? "angka font-display text-2xl font-extrabold text-tinta-3" : "angka font-display text-2xl font-extrabold"}>{average}</span>
          <span className="text-[0.75rem] text-tinta-2">rata-rata</span>
        </span>
        <Caret className="group-open/mapel:rotate-180" />
      </summary>
      {/* Isi mapel: kotak abu-abu menjorok, berbeda jelas dari baris rata-rata mapel */}
      <div className="px-5 pb-4 pt-2 sm:px-6">
        <div className="grid gap-1 rounded-kontrol border border-garis bg-kertas py-1 sm:ml-6">{children}</div>
      </div>
    </details>
  );
}

export async function GradesView({ studentId, linkItems = false }: { studentId: string; linkItems?: boolean }) {
  const { perCourse } = await getStudentGrades(studentId);
  if (perCourse.length === 0) {
    return (
      <EmptyState icon={<ChartBar />} title="Belum ada nilai">
        Nilai muncul setelah guru menilai tugas atau kuis.
      </EmptyState>
    );
  }

  return (
    <Sheet className="overflow-hidden">
      <div className="divide-y divide-garis">
        {perCourse.map(({ course, recap, tasks, quizzes }) => (
          <CourseRow
            key={course.id}
            name={course.subject.nama}
            summary={`Tugas ${formatScore(recap?.nilai_tugas)} · Kuis ${formatScore(recap?.nilai_kuis)}`}
            average={formatScore(recap?.rata_rata)}
            value={recap?.rata_rata ?? null}
          >
            <div className="divide-y divide-garis">
              <AverageRow
                kind="tugas"
                average={recap?.nilai_tugas}
                items={tasks.map((t) => ({
                  id: t.id,
                  title: t.title,
                  // Tugas lewat tenggat yang tidak dikumpulkan dihitung 0 di rekap
                  score: t.status === "terlewat" ? 0 : t.submission?.score ?? null,
                  note: t.status === "terlewat" ? "tidak dikumpulkan" : t.submission && isLate(t.submission, t) ? "terlambat" : undefined,
                  href: linkItems ? `/siswa/tugas/${t.id}` : undefined,
                }))}
              />
              <AverageRow
                kind="kuis"
                average={recap?.nilai_kuis}
                items={quizzes.map((q) => ({
                  id: q.id,
                  title: q.title,
                  score: q.status === "ditutup" ? 0 : q.score,
                  note: q.status === "ditutup" ? "tidak dikerjakan" : undefined,
                  href: linkItems ? `/siswa/kuis/${q.id}` : undefined,
                }))}
              />
            </div>
            {recap ? (
              <p className="px-4 pb-2 pt-1 text-[0.8125rem] text-tinta-2">
                Rata-rata semua tugas dan kuis yang sudah dinilai, tanpa bobot. Rekap ini indikatif, bukan nilai rapor.
              </p>
            ) : null}
          </CourseRow>
        ))}
      </div>
    </Sheet>
  );
}
