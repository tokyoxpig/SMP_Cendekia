import type { Metadata } from "next";
import { FilePdf, Student } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Field, Select } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { ReportPanel } from "@/components/report-panel";

export const metadata: Metadata = { title: "Ringkasan laporan" };

// US-23, US-24: Admin membuat ringkasan laporan untuk kelas mana pun (R-25)
export default async function AdminReportPage({ searchParams }: PageProps<"/admin/laporan">) {
  await requireRole("admin");
  const sp = await searchParams;
  const semester = await getActiveSemester();
  if (!semester) {
    return (
      <>
        <PageHeader title="Ringkasan laporan" />
        <EmptyState icon={<Student />} title="Belum ada semester aktif" action={<ButtonLink href="/admin/semester">Atur semester</ButtonLink>}>
          Laporan dibuat dari data semester aktif.
        </EmptyState>
      </>
    );
  }
  const supabase = await createClient();
  const { data } = await supabase.from("classes").select("id, nama").eq("semester_id", semester.id).is("deleted_at", null).order("nama");
  const classes = (data ?? []) as { id: string; nama: string }[];
  const selected = classes.find((c) => c.id === sp.kelas);

  return (
    <>
      <PageHeader
        title="Ringkasan laporan"
        description="Ringkasan perkembangan siswa dalam PDF untuk orang tua: presensi, tugas dan kuis, hafalan, dan catatan wali kelas. Wali kelas bisa membuatnya sendiri dari menu Perwalian."
      />
      {classes.length === 0 ? (
        <EmptyState icon={<FilePdf />} title="Belum ada kelas">
          Buat kelas di semester aktif terlebih dahulu.
        </EmptyState>
      ) : (
        <>
          <form className="mb-6 flex flex-wrap items-end gap-3">
            <Field label="Kelas" htmlFor="kelas">
              <Select id="kelas" name="kelas" defaultValue={selected?.id ?? ""} required className="w-48">
                <option value="">Pilih kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" variant="kedua">
              Tampilkan
            </Button>
          </form>
          {selected ? (
            <ReportPanel classId={selected.id} className={selected.nama} downloadPath="/admin/laporan/unduh" withClassParam />
          ) : (
            <p className="text-tinta-2">Pilih kelas untuk membuat laporan.</p>
          )}
        </>
      )}
    </>
  );
}
