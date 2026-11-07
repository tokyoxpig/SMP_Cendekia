import type { Metadata } from "next";
import Link from "next/link";
import { CaretDown, CaretRight, Student, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/queries";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { AddClass } from "./add-class";

const ROMAN: Record<number, string> = { 7: "VII", 8: "VIII", 9: "IX" };

export const metadata: Metadata = { title: "Kelas" };

export default async function ClassesPage() {
  await requireRole("admin");
  const semester = await getActiveSemester();
  if (!semester) {
    return (
      <>
        <PageHeader title="Kelas" />
        <EmptyState icon={<Student />} title="Belum ada semester aktif" action={<ButtonLink href="/admin/semester">Atur semester</ButtonLink>}>
          Kelas selalu dibuat di dalam semester. Buat dan aktifkan semester terlebih dahulu.
        </EmptyState>
      </>
    );
  }

  const [classes, members, teachers] = await db((tx) =>
    Promise.all([
      tx.classes.findMany({
        where: { semester_id: semester.id, deleted_at: null },
        select: { id: true, nama: true, tingkat: true, wali_kelas_id: true },
        orderBy: { nama: "asc" },
      }),
      tx.class_students.findMany({ where: { classes: { semester_id: semester.id } }, select: { class_id: true } }),
      tx.profiles.findMany({ where: { role: "guru", is_active: true, deleted_at: null }, select: { id: true, full_name: true }, orderBy: { full_name: "asc" } }),
    ]),
  );
  const countByClass = new Map<string, number>();
  for (const m of members) countByClass.set(m.class_id, (countByClass.get(m.class_id) ?? 0) + 1);
  const teacherName = new Map(teachers.map((t) => [t.id, t.full_name]));

  const byLevel = [7, 8, 9].map((t) => ({ tingkat: t, label: ROMAN[t], rows: classes.filter((c) => c.tingkat === t) }));
  // Jenjang pertama yang punya kelas terbuka lebih dulu
  const firstOpen = byLevel.find((g) => g.rows.length)?.tingkat ?? 7;

  return (
    <>
      <PageHeader title="Kelas" description={`Rombongan belajar semester ${semester.periode} ${semester.tahun_ajaran}.`} />
      <div className="grid gap-5">
        <AddClass teachers={teachers ?? []} />

        {/* Satu jenjang satu lipatan; name yang sama membuat hanya satu yang terbuka */}
        <div className="grid gap-3">
          {byLevel.map((group) => {
            const students = group.rows.reduce((sum, c) => sum + (countByClass.get(c.id) ?? 0), 0);
            return (
              <details key={group.tingkat} name="jenjang" open={group.tingkat === firstOpen} className="group/jenjang rounded-panel bg-lembar">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-panel px-5 py-3.5 hover:bg-lembar-2 [&::-webkit-details-marker]:hidden">
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="text-[1.1875rem] font-extrabold tracking-[-0.01em] text-tinta">Kelas {group.label}</span>
                    <span className="angka text-[0.9375rem] text-tinta-2">
                      {group.rows.length ? `${group.rows.length} kelas · ${students} siswa` : "Belum ada kelas"}
                    </span>
                  </span>
                  <CaretDown aria-hidden className="size-4 shrink-0 text-tinta-2 transition-transform duration-150 group-open/jenjang:rotate-180" />
                </summary>
                <div className="border-t border-garis">
                  {group.rows.length === 0 ? (
                    <p className="px-5 py-4 text-[0.9375rem] text-tinta-2">Belum ada kelas {group.label} di semester ini. Tekan Tambah kelas untuk membuatnya.</p>
                  ) : (
                    <ul className="divide-y divide-garis">
                      {group.rows.map((c) => {
                        const href = `/admin/kelas/${c.id}`;
                        const wali = c.wali_kelas_id ? (teacherName.get(c.wali_kelas_id) ?? "-") : null;
                        return (
                          <li key={c.id}>
                            <Link
                              href={href}
                              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-5 py-3.5 hover:bg-lembar-2 md:grid-cols-[7rem_minmax(0,1fr)_6rem_auto]"
                            >
                              <span className="text-[1.0625rem] font-extrabold text-tinta group-hover:text-biru group-hover:underline">{c.nama}</span>
                              <span className={wali ? "text-[0.9375rem] text-tinta-2 max-md:col-start-1 max-md:row-start-2" : "text-[0.9375rem] font-semibold text-merah max-md:col-start-1 max-md:row-start-2"}>
                                {wali ? (
                                  <>
                                    Wali kelas <span className="font-semibold text-tinta">{wali}</span>
                                  </>
                                ) : (
                                  "Wali kelas belum ditentukan"
                                )}
                              </span>
                              <span className="angka flex items-center gap-1.5 text-[0.9375rem] text-tinta max-md:hidden">
                                <UsersThree aria-hidden className="size-[18px] text-tinta-3" />
                                {countByClass.get(c.id) ?? 0} siswa
                              </span>
                              <CaretRight aria-hidden className="size-4 text-tinta-3 max-md:row-span-2" />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </>
  );
}
