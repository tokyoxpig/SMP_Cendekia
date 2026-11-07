import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/queries";
import { BackLink, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { SubjectSwatch } from "@/components/subject";
import { ButtonLink } from "@/components/ui/button";
import { addStudentsToClass, deleteClass, removeStudentFromClass, saveClass } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Detail kelas" };

export default async function ClassDetailPage({ params }: PageProps<"/admin/kelas/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  const semester = await getActiveSemester();

  const [kelas] = await db((tx) =>
    tx.classes.findMany({ where: { id }, select: { id: true, nama: true, tingkat: true, wali_kelas_id: true, semester_id: true, deleted_at: true } }),
  );
  if (!kelas || kelas.deleted_at) notFound();

  const [members, teachers, students, enrolledAny, assignmentRows] = await db((tx) =>
    Promise.all([
      tx.class_students.findMany({ where: { class_id: id }, select: { profiles: { select: { id: true, full_name: true, nomor_induk: true } } } }),
      tx.profiles.findMany({ where: { role: "guru", is_active: true, deleted_at: null }, select: { id: true, full_name: true }, orderBy: { full_name: "asc" } }),
      tx.profiles.findMany({
        where: { role: "siswa", is_active: true, deleted_at: null },
        select: { id: true, full_name: true, nomor_induk: true },
        orderBy: { full_name: "asc" },
      }),
      tx.class_students.findMany({ where: { classes: { semester_id: kelas.semester_id, deleted_at: null } }, select: { student_id: true } }),
      tx.teaching_assignments.findMany({
        where: { class_id: id, deleted_at: null, subjects: {} },
        select: { id: true, teacher_id: true, subjects: { select: { nama: true, color: true } } },
      }),
    ]),
  );
  const assignments = assignmentRows.map(({ subjects, ...a }) => ({ ...a, subject: subjects }));

  const roster = members.map((m) => m.profiles).sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
  const taken = new Set(enrolledAny.map((r) => r.student_id));
  const available = students.filter((s) => !taken.has(s.id));
  const teacherName = new Map(teachers.map((t) => [t.id, t.full_name]));
  const isActiveSemester = semester?.id === kelas.semester_id;

  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/kelas">Kelas</BackLink>}
        title={`Kelas ${kelas.nama}`}
        description={`${roster.length} siswa. Wali kelas: ${kelas.wali_kelas_id ? (teacherName.get(kelas.wali_kelas_id) ?? "-") : "belum ditentukan"}.`}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          <Sheet className="p-5">
            <SectionTitle>Siswa di kelas ini</SectionTitle>
            {roster.length === 0 ? (
              <p className="text-sm text-tinta-2">Belum ada siswa. Tambahkan dari daftar siswa yang belum punya kelas.</p>
            ) : (
              <ol className="divide-y divide-garis">
                {roster.map((s, i) => (
                  <li key={s.id} className="flex items-center gap-3 py-2">
                    <span className="angka w-6 text-right text-sm text-tinta-2">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      {s.full_name}
                      {s.nomor_induk ? <span className="angka ml-2 text-sm text-tinta-2">{s.nomor_induk}</span> : null}
                    </span>
                    <ActionForm toast
                      action={removeStudentFromClass.bind(null, id, s.id)}
                      submitLabel="Keluarkan"
                      submitVariant="polos"
                      submitSize="sm"
                      hideMessage
                      confirmText={`Keluarkan ${s.full_name} dari kelas ${kelas.nama}?`}
                    />
                  </li>
                ))}
              </ol>
            )}
          </Sheet>

          {available.length > 0 ? (
            <Sheet className="p-5">
              <SectionTitle>Tambah siswa</SectionTitle>
              <p className="mb-3 text-sm text-tinta-2">Siswa aktif yang belum punya kelas di semester ini.</p>
              <ActionForm toast action={addStudentsToClass.bind(null, id)} submitLabel="Tambahkan ke kelas" resetOnSuccess>
                <fieldset className="grid max-h-80 gap-0.5 overflow-y-auto rounded-kontrol border border-garis px-3 py-1 sm:grid-cols-2">
                  <legend className="sr-only">Pilih siswa</legend>
                  {available.map((s) => (
                    <Checkbox key={s.id} name="student_id" value={s.id} label={s.full_name} />
                  ))}
                </fieldset>
              </ActionForm>
            </Sheet>
          ) : null}
        </div>

        <div className="grid content-start gap-6">
          <Sheet className="p-5">
            <SectionTitle
              action={
                isActiveSemester ? (
                  <ButtonLink href={`/admin/pengampu?kelas=${id}`} variant="polos" size="sm">
                    Atur
                  </ButtonLink>
                ) : null
              }
            >
              Mata pelajaran
            </SectionTitle>
            {assignments.length === 0 ? (
              <p className="text-sm text-tinta-2">Belum ada mata pelajaran dan guru pengampu untuk kelas ini.</p>
            ) : (
              <ul className="grid gap-2">
                {assignments.map((a) => (
                  <li key={a.id} className="flex items-center gap-2.5">
                    <SubjectSwatch color={a.subject.color} />
                    <span className="flex-1">{a.subject.nama}</span>
                    <span className="text-sm text-tinta-2">{teacherName.get(a.teacher_id) ?? "-"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Sheet>

          <Sheet className="p-5">
            <SectionTitle>Ubah kelas</SectionTitle>
            <ActionForm toast action={saveClass.bind(null, id)} submitLabel="Simpan" submitVariant="kedua">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Nama kelas" htmlFor="nama">
                  <Input id="nama" name="nama" defaultValue={kelas.nama} required maxLength={10} />
                </Field>
                <Field label="Tingkat" htmlFor="tingkat">
                  <Select id="tingkat" name="tingkat" defaultValue={String(kelas.tingkat)}>
                    <option value="7">VII</option>
                    <option value="8">VIII</option>
                    <option value="9">IX</option>
                  </Select>
                </Field>
              </div>
              <Field label="Wali kelas" htmlFor="wali_kelas_id">
                <Select id="wali_kelas_id" name="wali_kelas_id" defaultValue={kelas.wali_kelas_id ?? ""}>
                  <option value="">Belum ditentukan</option>
                  {(teachers ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
            </ActionForm>
            <div className="mt-5 border-t border-garis pt-4">
              <ActionForm toast
                action={deleteClass.bind(null, id)}
                submitLabel="Hapus kelas"
                submitVariant="bahaya"
                submitSize="sm"
                confirmText={`Hapus kelas ${kelas.nama}? Riwayat nilai dan presensinya tetap tersimpan.`}
              />
            </div>
          </Sheet>
        </div>
      </div>
    </>
  );
}
