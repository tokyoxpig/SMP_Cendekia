import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpenText } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getClassRoster } from "@/lib/data/queries";
import { getHafalan, getSurahList, getUstadzClasses } from "@/lib/data/tahfiz";
import { PageTitle } from "@/components/emas/page-title";
import { Block } from "@/components/emas/block";
import { HafalanTable } from "@/components/hafalan-table";
import { ActionForm } from "@/components/ui/action-form";
import { FormMessage } from "@/components/ui/form-message";
import { buttonClass } from "@/components/ui/button";
import { todayWib, weekRangeWib } from "@/lib/format";
import { deleteHafalan } from "@/app/guru/actions";
import { HafalanForm } from "./hafalan-form";

export const metadata: Metadata = { title: "Catat hafalan" };

// US-22: ustadz mencatat setoran siswa kelas yang ditugaskan kepadanya.
// Hanya entri miliknya sendiri yang bisa diubah atau dihapus (RLS).
export default async function UstadzClassPage({ params, searchParams }: PageProps<"/guru/tahfiz/[classId]">) {
  const viewer = await requireRole("guru");
  const { classId } = await params;
  const sp = await searchParams;
  const kelas = (await getUstadzClasses(viewer.id)).find((c) => c.id === classId);
  if (!kelas) notFound();

  const week = weekRangeWib();
  const [students, surahs, entries] = await Promise.all([getClassRoster(classId), getSurahList(), getHafalan(classId)]);
  const editing = typeof sp.ubah === "string" ? entries.find((e) => e.id === sp.ubah && e.ustadz_id === viewer.id) : undefined;
  const thisWeek = new Set(entries.filter((e) => e.tanggal >= week.start && e.tanggal <= week.end).map((e) => e.student_id));
  const belum = students.filter((s) => !thisWeek.has(s.id));

  return (
    <>
      <PageTitle
        icon={<BookOpenText aria-hidden weight="fill" />}
        title={`Tahfiz ${kelas.nama}`}
        crumbs={[{ href: "/guru", label: "Beranda" }, { href: "/guru/tahfiz", label: "Tahfiz" }, { label: kelas.nama }]}
      />
      {sp.tersimpan ? <FormMessage className="mb-4" state={{ success: "Perubahan setoran tersimpan." }} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Block title={editing ? "Ubah setoran" : "Catat setoran"}>
          <HafalanForm key={editing?.id ?? "baru"} classId={classId} students={students} surahs={surahs} today={todayWib()} entry={editing} />
        </Block>
        <Block title="Belum setor minggu ini" description="Senin sampai Minggu, waktu WIB.">
          {belum.length === 0 ? (
            <p className="text-sm text-tinta-2">Semua siswa sudah tercatat minggu ini.</p>
          ) : (
            <ul className="grid gap-1">
              {belum.map((s) => (
                <li key={s.id} className="min-h-9 py-1.5">
                  {s.full_name}
                </li>
              ))}
            </ul>
          )}
        </Block>
      </div>

      <div className="mt-5">
        <Block title="Riwayat setoran">
          <HafalanTable
            entries={entries}
            actions={(e) =>
              e.ustadz_id === viewer.id ? (
                <>
                  <Link href={`/guru/tahfiz/${classId}?ubah=${e.id}`} className={buttonClass("kedua", "sm")}>
                    Ubah
                  </Link>
                  <ActionForm toast
                    action={deleteHafalan.bind(null, classId, e.id)}
                    submitLabel="Hapus"
                    submitVariant="polos"
                    submitSize="sm"
                    hideMessage
                    confirmText={`Hapus catatan setoran ${e.studentName ?? ""}?`}
                  />
                </>
              ) : null
            }
          />
        </Block>
      </div>
    </>
  );
}
