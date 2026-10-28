import { UsersThree } from "@phosphor-icons/react/dist/ssr";
import { requireWaliClass } from "@/lib/data/homeroom";
import { PageTitle } from "@/components/emas/page-title";
import { CourseTabs } from "@/components/course-tabs";

const TABS = [
  { slug: "nilai", label: "Nilai" },
  { slug: "presensi", label: "Presensi" },
  { slug: "hafalan", label: "Hafalan" },
  { slug: "catatan", label: "Catatan wali" },
  { slug: "laporan", label: "Laporan" },
];

// Halaman wali kelas (US-20). Hanya wali kelas ini pada semester aktif;
// RLS juga membatasi data yang terbaca dan menolak semua perubahan nilai/presensi.
export default async function HomeroomLayout({ children, params }: LayoutProps<"/guru/wali/[classId]">) {
  const { classId } = await params;
  const { kelas } = await requireWaliClass(classId);

  return (
    <>
      <PageTitle
        icon={<UsersThree aria-hidden weight="fill" />}
        title={`Perwalian ${kelas.nama}`}
        crumbs={[{ href: "/guru", label: "Beranda" }, { href: "/guru/wali", label: "Perwalian" }, { label: kelas.nama }]}
      />
      <CourseTabs base={`/guru/wali/${classId}`} tabs={TABS} />
      {children}
    </>
  );
}
