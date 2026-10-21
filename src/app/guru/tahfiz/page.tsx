import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getClassRoster } from "@/lib/data/queries";
import { getHafalan, getUstadzClasses } from "@/lib/data/tahfiz";
import { EmptyState, Sheet } from "@/components/ui/misc";
import { PageTitle } from "@/components/emas/page-title";
import { StatusChip } from "@/components/ui/status-chip";
import { weekRangeWib } from "@/lib/format";

export const metadata: Metadata = { title: "Tahfiz" };

const crumbs = [{ href: "/guru", label: "Beranda" }, { label: "Tahfiz" }];

// US-22: kelas yang ditugaskan Admin kepada ustadz ini
export default async function UstadzHomePage() {
  const viewer = await requireRole("guru");
  const classes = await getUstadzClasses(viewer.id);
  const week = weekRangeWib();

  if (classes.length === 0) {
    return (
      <>
        <PageTitle icon={<BookOpenText aria-hidden weight="fill" />} title="Tahfiz" crumbs={crumbs} />
        <EmptyState icon={<BookOpenText />} title="Belum ditugaskan">
          Admin sekolah menugaskan ustadz tahfiz ke kelas. Hubungi Tata Usaha bila kelas Anda belum muncul.
        </EmptyState>
      </>
    );
  }

  const summary = await Promise.all(
    classes.map(async (c) => {
      const [roster, entries] = await Promise.all([getClassRoster(c.id), getHafalan(c.id, { from: week.start, to: week.end })]);
      const done = new Set(entries.map((e) => e.student_id));
      return { ...c, total: roster.length, belum: roster.filter((s) => !done.has(s.id)).length };
    }),
  );

  return (
    <>
      <PageTitle
        icon={<BookOpenText aria-hidden weight="fill" />}
        title="Tahfiz"
        crumbs={crumbs}
        description="Catat setoran baru dan murajaah siswa. Catatan ini menjadi bahan ringkasan laporan untuk orang tua."
      />
      <Sheet className="divide-y divide-garis">
        {summary.map((c) => (
          <Link key={c.id} href={`/guru/tahfiz/${c.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-lembar-2">
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-bold">{c.nama}</span>
              <span className="angka block text-sm text-tinta-2">{c.total} siswa</span>
            </span>
            {c.belum ? (
              <StatusChip tone="stabilo">{c.belum} belum setor minggu ini</StatusChip>
            ) : (
              <StatusChip tone="sukses">Semua sudah setor minggu ini</StatusChip>
            )}
            <CaretRight aria-hidden className="size-4 shrink-0 text-tinta-2" />
          </Link>
        ))}
      </Sheet>
    </>
  );
}
