import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, Student } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/queries";
import { getTahfizAssignments } from "@/lib/data/tahfiz";
import { EmptyState, PageHeader, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Select } from "@/components/ui/field";
import { ButtonLink } from "@/components/ui/button";
import { assignUstadz, removeUstadz } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Tahfiz" };

// US-21: Admin menugaskan ustadz (akun guru) ke kelas. Bukan mata pelajaran:
// tidak ada materi, tugas, atau presensi; hanya pencatatan setoran hafalan.
export default async function TahfizAdminPage() {
  await requireRole("admin");
  const semester = await getActiveSemester();
  if (!semester) {
    return (
      <>
        <PageHeader title="Tahfiz" />
        <EmptyState icon={<Student />} title="Belum ada semester aktif" action={<ButtonLink href="/admin/semester">Atur semester</ButtonLink>}>
          Ustadz ditugaskan ke kelas di semester aktif.
        </EmptyState>
      </>
    );
  }

  const [classes, teachers] = await db((tx) =>
    Promise.all([
      tx.classes.findMany({ where: { semester_id: semester.id, deleted_at: null }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
      tx.profiles.findMany({ where: { role: "guru", is_active: true, deleted_at: null }, select: { id: true, full_name: true }, orderBy: { full_name: "asc" } }),
    ]),
  );
  const assigned = await getTahfizAssignments(classes.map((c) => c.id));

  return (
    <>
      <PageHeader
        title="Tahfiz"
        description="Tugaskan satu atau lebih ustadz ke tiap kelas. Semua siswa di kelas itu ikut tercatat. Ustadz mencatat setoran lewat menu Tahfiz di akun gurunya; wali kelas dan Admin hanya membaca."
      />
      {classes.length === 0 ? (
        <EmptyState icon={<Student />} title="Belum ada kelas" action={<ButtonLink href="/admin/kelas">Buat kelas</ButtonLink>}>
          Buat kelas di semester aktif terlebih dahulu.
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis">
          {classes.map((c) => {
            const ustadz = assigned.get(c.id) ?? [];
            const available = teachers.filter((t) => !ustadz.some((u) => u.id === t.id));
            return (
              <div key={c.id} className="grid gap-3 px-5 py-4 lg:grid-cols-[10rem_minmax(0,1fr)_minmax(0,26rem)] lg:items-center">
                <div className="flex items-center justify-between gap-3 lg:block">
                  <h2 className="text-[1.0625rem] font-extrabold text-tinta">{c.nama}</h2>
                  <Link href={`/admin/tahfiz/${c.id}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-biru hover:underline">
                    <BookOpenText aria-hidden className="size-4" /> Catatan hafalan
                  </Link>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ustadz.length === 0 ? <span className="text-sm text-tinta-2">Belum ada ustadz.</span> : null}
                  {ustadz.map((u) => (
                    <span key={u.id} className="inline-flex items-center gap-1 rounded-full border border-garis-kuat bg-lembar py-0.5 pl-3 pr-1 text-sm">
                      {u.name}
                      <ActionForm toast
                        action={removeUstadz.bind(null, c.id, u.id)}
                        submitLabel="Lepas"
                        submitVariant="polos"
                        submitSize="sm"
                        hideMessage
                        confirmText={`Lepas ${u.name} dari tahfiz ${c.nama}? Catatan yang sudah ada tetap tersimpan.`}
                      />
                    </span>
                  ))}
                </div>
                {available.length ? (
                  <ActionForm toast action={assignUstadz.bind(null, c.id)} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2" submitLabel="Tugaskan" submitVariant="kedua">
                    <label htmlFor={`ustadz-${c.id}`} className="sr-only">
                      Guru untuk tahfiz {c.nama}
                    </label>
                    <Select id={`ustadz-${c.id}`} name="ustadz_id" defaultValue="" required>
                      <option value="">Pilih guru</option>
                      {available.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name}
                        </option>
                      ))}
                    </Select>
                  </ActionForm>
                ) : (
                  <span className="text-sm text-tinta-2">Semua guru sudah ditugaskan.</span>
                )}
              </div>
            );
          })}
        </Sheet>
      )}
    </>
  );
}
