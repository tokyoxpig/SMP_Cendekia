import type { Metadata } from "next";
import Link from "next/link";
import { CaretDown, Student, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ButtonLink, buttonClass } from "@/components/ui/button";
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

  const supabase = await createClient();
  const [{ data: classes }, { data: members }, { data: teachers }] = await Promise.all([
    supabase.from("classes").select("id, nama, tingkat, wali_kelas_id").eq("semester_id", semester.id).is("deleted_at", null).order("nama"),
    supabase.from("class_students").select("class_id, classes!inner(semester_id)").eq("classes.semester_id", semester.id),
    supabase.from("profiles").select("id, full_name").eq("role", "guru").eq("is_active", true).is("deleted_at", null).order("full_name"),
  ]);
  const countByClass = new Map<string, number>();
  for (const m of members ?? []) countByClass.set(m.class_id, (countByClass.get(m.class_id) ?? 0) + 1);
  const teacherName = new Map((teachers ?? []).map((t) => [t.id, t.full_name]));

  const byLevel = [7, 8, 9].map((t) => ({ tingkat: t, label: ROMAN[t], rows: (classes ?? []).filter((c) => c.tingkat === t) }));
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
              <details key={group.tingkat} name="jenjang" open={group.tingkat === firstOpen} className="group/jenjang rounded-md border border-garis bg-lembar">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="font-display text-base font-bold uppercase tracking-wide text-tinta sm:text-[1.0625rem]">Kelas {group.label}</span>
                    <span className="angka text-sm text-tinta-2">
                      {group.rows.length ? `${group.rows.length} kelas · ${students} siswa` : "Belum ada kelas"}
                    </span>
                  </span>
                  <CaretDown aria-hidden className="size-4 shrink-0 text-tinta-2 transition-transform duration-150 group-open/jenjang:rotate-180" />
                </summary>
                <div className="border-t border-garis px-4 sm:px-5">
                  {group.rows.length === 0 ? (
                    <p className="py-4 text-sm text-tinta-2">Belum ada kelas {group.label} di semester ini. Tekan Tambah kelas untuk membuatnya.</p>
                  ) : (
                    <ul className="divide-y divide-garis">
                      {group.rows.map((c) => {
                        const href = `/admin/kelas/${c.id}`;
                        const wali = c.wali_kelas_id ? (teacherName.get(c.wali_kelas_id) ?? "-") : null;
                        return (
                          <li key={c.id} className="grid gap-1.5 py-4">
                            <Link href={href} className="justify-self-start font-display text-lg font-bold text-tinta hover:underline">
                              {c.nama}
                            </Link>
                            <p className={wali ? "text-[0.8125rem] font-semibold text-tinta" : "text-[0.8125rem] font-semibold text-merah"}>
                              {wali ? `Wali kelas: ${wali}` : "Wali kelas belum ditentukan"}
                            </p>
                            <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[2rem_minmax(0,1fr)_auto]">
                              <span aria-hidden className="grid size-8 place-items-center rounded-md border border-garis text-tinta-2">
                                <UsersThree className="size-[18px]" />
                              </span>
                              <span className="angka text-sm font-medium text-tinta">{countByClass.get(c.id) ?? 0} siswa</span>
                              <Link
                                href={href}
                                tabIndex={-1}
                                aria-hidden
                                className={buttonClass("kedua", "sm", "col-span-2 w-full text-[0.75rem] uppercase tracking-wide sm:col-span-1 sm:w-auto")}
                              >
                                Detail kelas
                              </Link>
                            </div>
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
