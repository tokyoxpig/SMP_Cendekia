import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, Student } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { EmptyState, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { ButtonLink } from "@/components/ui/button";
import { saveClass } from "@/app/admin/actions";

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

  const byLevel = [7, 8, 9].map((t) => ({ tingkat: t, rows: (classes ?? []).filter((c) => c.tingkat === t) }));

  return (
    <>
      <PageHeader title="Kelas" description={`Rombongan belajar semester ${semester.periode} ${semester.tahun_ajaran}.`} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="grid content-start gap-6">
          {(classes ?? []).length === 0 ? (
            <EmptyState icon={<Student />} title="Belum ada kelas">
              Tambahkan kelas pertama lewat formulir di samping.
            </EmptyState>
          ) : (
            byLevel
              .filter((g) => g.rows.length > 0)
              .map((group) => (
                <div key={group.tingkat}>
                  <SectionTitle>Kelas {group.tingkat === 7 ? "VII" : group.tingkat === 8 ? "VIII" : "IX"}</SectionTitle>
                  <Sheet className="divide-y divide-garis overflow-hidden">
                    {group.rows.map((c) => (
                      <Link key={c.id} href={`/admin/kelas/${c.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-lembar-2">
                        <span className="w-16 font-display text-lg font-bold">{c.nama}</span>
                        <span className="min-w-0 flex-1 text-sm text-tinta-2">
                          <span className="angka">{countByClass.get(c.id) ?? 0}</span> siswa
                          <span className="block truncate">
                            Wali kelas: {c.wali_kelas_id ? (teacherName.get(c.wali_kelas_id) ?? "-") : "belum ditentukan"}
                          </span>
                        </span>
                        <CaretRight aria-hidden className="size-4 text-tinta-2" />
                      </Link>
                    ))}
                  </Sheet>
                </div>
              ))
          )}
        </section>

        <Sheet className="h-fit p-5">
          <SectionTitle>Tambah kelas</SectionTitle>
          <ActionForm action={saveClass.bind(null, null)} submitLabel="Tambah kelas">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Nama kelas" htmlFor="nama" hint="Contoh: VIII-A">
                <Input id="nama" name="nama" required maxLength={10} autoCapitalize="characters" />
              </Field>
              <Field label="Tingkat" htmlFor="tingkat">
                <Select id="tingkat" name="tingkat" defaultValue="7">
                  <option value="7">VII</option>
                  <option value="8">VIII</option>
                  <option value="9">IX</option>
                </Select>
              </Field>
            </div>
            <Field label="Wali kelas" htmlFor="wali_kelas_id">
              <Select id="wali_kelas_id" name="wali_kelas_id" defaultValue="">
                <option value="">Belum ditentukan</option>
                {(teachers ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </Select>
            </Field>
          </ActionForm>
        </Sheet>
      </div>
    </>
  );
}
