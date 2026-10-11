import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getGradingRows } from "@/lib/data/teacher";
import { EmptyState } from "@/components/ui/misc";
import { GradingList } from "@/components/emas/grading-list";

export const metadata: Metadata = { title: "Perlu dinilai" };

// Pekerjaan siswa di kelas ini yang menunggu nilai, paling lama menunggu di atas
export default async function CourseGradingPage({ params }: PageProps<"/guru/kelas/[taId]/penilaian">) {
  const viewer = await requireRole("guru");
  const { taId } = await params;
  const { rows } = await getGradingRows(viewer.id, taId);
  const total = rows.reduce((sum, r) => sum + r.pending, 0);

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-tinta-2">
          {total ? (
            <>
              <span className="angka font-semibold text-tinta">{total}</span> pekerjaan siswa menunggu nilai.
            </>
          ) : (
            "Tidak ada pekerjaan yang menunggu nilai."
          )}
        </p>
        <Link href={`/guru/nilai?kelas=${taId}`} className="text-sm font-medium text-(--emas-tautan) hover:underline">
          Lihat buku nilai kelas ini
        </Link>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={<CheckCircle />} title="Semua sudah dinilai">
          Pengumpulan tugas dan esai kuis baru akan muncul di sini.
        </EmptyState>
      ) : (
        <div className="rounded-md border border-garis bg-lembar px-4 sm:px-5">
          <GradingList rows={rows} now={new Date()} showCourse={false} />
        </div>
      )}
    </section>
  );
}
