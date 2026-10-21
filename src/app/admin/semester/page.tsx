import type { Metadata } from "next";
import { CalendarBlank } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { ButtonLink } from "@/components/ui/button";
import { activateSemester, createSemester } from "@/app/admin/actions";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Semester" };

type Semester = {
  id: string;
  tahun_ajaran: string;
  periode: string;
  is_active: boolean;
  starts_on: string | null;
  ends_on: string | null;
};

export default async function SemesterPage() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("semesters")
    .select("id, tahun_ajaran, periode, is_active, starts_on, ends_on")
    .order("tahun_ajaran", { ascending: false })
    .order("periode", { ascending: true });
  const semesters = (data ?? []) as Semester[];
  const year = new Date().getFullYear();

  return (
    <>
      <PageHeader
        title="Semester"
        description="Hanya satu semester yang aktif. Guru dan siswa hanya melihat kelas, materi, dan tugas di semester aktif."
        actions={
          semesters.length > 1 ? (
            <ButtonLink href="/admin/semester/kenaikan" variant="kedua">
              Salin semester dan kenaikan kelas
            </ButtonLink>
          ) : null
        }
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section>
          {semesters.length === 0 ? (
            <EmptyState icon={<CalendarBlank />} title="Belum ada semester">
              Buat semester pertama, lalu aktifkan agar kelas bisa diatur.
            </EmptyState>
          ) : (
            <Sheet className="divide-y divide-garis">
              {semesters.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {s.periode} {s.tahun_ajaran}
                    </p>
                    {s.starts_on || s.ends_on ? (
                      <p className="angka text-sm text-tinta-2">
                        {s.starts_on ? formatDate(s.starts_on) : "?"} sampai {s.ends_on ? formatDate(s.ends_on) : "?"}
                      </p>
                    ) : null}
                  </div>
                  {s.is_active ? (
                    <StatusChip tone="sukses">Aktif</StatusChip>
                  ) : (
                    <ActionForm
                      action={activateSemester.bind(null, s.id)}
                      submitLabel="Aktifkan"
                      submitVariant="kedua"
                      submitSize="sm"
                      hideMessage
                      confirmText={`Aktifkan semester ${s.periode} ${s.tahun_ajaran}? Kelas di semester lain tidak akan tampil untuk guru dan siswa.`}
                    />
                  )}
                </div>
              ))}
            </Sheet>
          )}
        </section>

        <Sheet className="h-fit p-5">
          <SectionTitle>Buat semester</SectionTitle>
          <ActionForm action={createSemester} submitLabel="Buat semester" resetOnSuccess>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Tahun ajaran" htmlFor="tahun_ajaran">
                <Input id="tahun_ajaran" name="tahun_ajaran" required placeholder={`${year}/${year + 1}`} pattern="\d{4}/\d{4}" />
              </Field>
              <Field label="Periode" htmlFor="periode">
                <Select id="periode" name="periode" defaultValue="Ganjil">
                  <option>Ganjil</option>
                  <option>Genap</option>
                </Select>
              </Field>
              <Field label="Mulai" htmlFor="starts_on">
                <Input id="starts_on" name="starts_on" type="date" />
              </Field>
              <Field label="Selesai" htmlFor="ends_on">
                <Input id="ends_on" name="ends_on" type="date" />
              </Field>
            </div>
          </ActionForm>
        </Sheet>
      </div>
    </>
  );
}
