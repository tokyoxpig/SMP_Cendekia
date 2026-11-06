import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { getClassRoster } from "@/lib/data/queries";
import { getWaliClasses } from "@/lib/data/homeroom";
import { EmptyState, Sheet } from "@/components/ui/misc";
import { PageTitle } from "@/components/emas/page-title";

export const metadata: Metadata = { title: "Perwalian" };

const crumbs = [{ href: "/guru", label: "Beranda" }, { label: "Perwalian" }];

// US-20: kelas yang diwalikan guru ini pada semester aktif (R-10)
export default async function HomeroomListPage() {
  const viewer = await requireRole("guru");
  const classes = await getWaliClasses(viewer.id);
  // Guru yang bukan wali kelas tidak punya menu Perwalian; bila alamatnya dibuka langsung, kembali ke beranda
  if (classes.length === 0) redirect("/guru");
  const rosters = await Promise.all(classes.map((c) => getClassRoster(c.id)));

  return (
    <>
      <PageTitle
        icon={<UsersThree aria-hidden weight="fill" />}
        title="Perwalian"
        crumbs={crumbs}
        description="Rekap nilai, presensi, dan hafalan semua mata pelajaran di kelas yang Anda walikan, serta ringkasan laporan untuk orang tua."
      />
      {classes.length === 0 ? (
        <EmptyState icon={<UsersThree />} title="Bukan wali kelas">
          Anda belum ditetapkan sebagai wali kelas di semester ini.
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis">
          {classes.map((c, i) => (
            <Link key={c.id} href={`/guru/wali/${c.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-lembar-2">
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-bold">{c.nama}</span>
                <span className="angka block text-sm text-tinta-2">{rosters[i].length} siswa</span>
              </span>
              <CaretRight aria-hidden className="size-4 shrink-0 text-tinta-2" />
            </Link>
          ))}
        </Sheet>
      )}
    </>
  );
}
