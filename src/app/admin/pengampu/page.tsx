import type { Metadata } from "next";
import { ChalkboardTeacher } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { EmptyState, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { ButtonLink } from "@/components/ui/button";
import { subjectStyle } from "@/components/subject";
import { deleteAssignment, saveAssignment } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Guru pengampu" };

type Assignment = {
  id: string;
  class_id: string;
  teacher_id: string;
  bobot_tugas: number;
  subject: { id: string; nama: string; color: string };
};

export default async function AssignmentsPage({ searchParams }: PageProps<"/admin/pengampu">) {
  await requireRole("admin");
  const params = await searchParams;
  const semester = await getActiveSemester();
  if (!semester) {
    return (
      <>
        <PageHeader title="Guru pengampu" />
        <EmptyState icon={<ChalkboardTeacher />} title="Belum ada semester aktif" action={<ButtonLink href="/admin/semester">Atur semester</ButtonLink>}>
          Guru pengampu ditetapkan per kelas di semester aktif.
        </EmptyState>
      </>
    );
  }

  const supabase = await createClient();
  const [{ data: classes }, { data: subjects }, { data: teachers }, { data: assignments }] = await Promise.all([
    supabase.from("classes").select("id, nama").eq("semester_id", semester.id).is("deleted_at", null).order("nama"),
    supabase.from("subjects").select("id, nama").is("deleted_at", null).order("nama"),
    supabase.from("profiles").select("id, full_name").eq("role", "guru").eq("is_active", true).is("deleted_at", null).order("full_name"),
    supabase
      .from("teaching_assignments")
      .select("id, class_id, teacher_id, bobot_tugas, subject:subjects!inner(id, nama, color), classes!inner(semester_id)")
      .eq("classes.semester_id", semester.id)
      .is("deleted_at", null),
  ]);

  const rows = (assignments ?? []) as unknown as Assignment[];
  const teacherOptions = teachers ?? [];
  const selectedClass = typeof params.kelas === "string" ? params.kelas : "";

  return (
    <>
      <PageHeader
        title="Guru pengampu"
        description="Tentukan mata pelajaran apa saja yang diajarkan di setiap kelas dan siapa gurunya. Guru hanya melihat mata pelajaran dan kelas yang diampunya."
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="grid content-start gap-6">
          {(classes ?? []).length === 0 ? (
            <EmptyState icon={<ChalkboardTeacher />} title="Belum ada kelas" action={<ButtonLink href="/admin/kelas">Atur kelas</ButtonLink>}>
              Buat kelas terlebih dahulu.
            </EmptyState>
          ) : (
            (classes ?? []).map((c) => {
              const list = rows.filter((r) => r.class_id === c.id).sort((a, b) => a.subject.nama.localeCompare(b.subject.nama, "id"));
              return (
                <div key={c.id} id={`kelas-${c.id}`}>
                  <SectionTitle>Kelas {c.nama}</SectionTitle>
                  {list.length === 0 ? (
                    <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-3 text-sm text-tinta-2">
                      Belum ada mata pelajaran di kelas ini.
                    </p>
                  ) : (
                    <Sheet className="divide-y divide-garis overflow-hidden">
                      {list.map((a) => (
                        <details key={a.id} className="group">
                          <summary
                            className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 py-3 pl-5 pr-4 hover:bg-lembar-2 [&::-webkit-details-marker]:hidden"
                            style={subjectStyle(a.subject.color)}
                          >
                            <span className="min-w-0 flex-1 font-medium">{a.subject.nama}</span>
                            <span className="text-sm text-tinta-2">
                              {teacherOptions.find((t) => t.id === a.teacher_id)?.full_name ?? "Guru nonaktif"}
                            </span>
                            <span className="angka text-sm text-tinta-2">
                              Tugas {a.bobot_tugas}% · Kuis {100 - a.bobot_tugas}%
                            </span>
                          </summary>
                          <div className="border-t border-garis bg-kertas px-5 py-4">
                            <ActionForm action={saveAssignment.bind(null, a.id)} submitLabel="Simpan" submitVariant="kedua">
                              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
                                <Field label="Guru pengampu" htmlFor={`teacher-${a.id}`}>
                                  <Select id={`teacher-${a.id}`} name="teacher_id" defaultValue={a.teacher_id}>
                                    {teacherOptions.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.full_name}
                                      </option>
                                    ))}
                                  </Select>
                                </Field>
                                <Field label="Bobot tugas (%)" htmlFor={`bobot-${a.id}`} hint="Sisanya bobot kuis.">
                                  <Input id={`bobot-${a.id}`} name="bobot_tugas" type="number" min={0} max={100} defaultValue={a.bobot_tugas} />
                                </Field>
                              </div>
                            </ActionForm>
                            <div className="mt-4">
                              <ActionForm
                                action={deleteAssignment.bind(null, a.id)}
                                submitLabel="Lepas mata pelajaran dari kelas"
                                submitVariant="polos"
                                submitSize="sm"
                                confirmText={`Lepas ${a.subject.nama} dari kelas ${c.nama}? Materi, tugas, dan nilainya tetap tersimpan.`}
                              />
                            </div>
                          </div>
                        </details>
                      ))}
                    </Sheet>
                  )}
                </div>
              );
            })
          )}
        </section>

        <Sheet className="h-fit p-5 lg:sticky lg:top-6">
          <SectionTitle>Tetapkan pengampu</SectionTitle>
          <ActionForm action={saveAssignment.bind(null, null)} submitLabel="Simpan">
            <Field label="Kelas" htmlFor="class_id">
              <Select id="class_id" name="class_id" required defaultValue={selectedClass}>
                <option value="" disabled>
                  Pilih kelas
                </option>
                {(classes ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Mata pelajaran" htmlFor="subject_id">
              <Select id="subject_id" name="subject_id" required defaultValue="">
                <option value="" disabled>
                  Pilih mata pelajaran
                </option>
                {(subjects ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Guru pengampu" htmlFor="teacher_id">
              <Select id="teacher_id" name="teacher_id" required defaultValue="">
                <option value="" disabled>
                  Pilih guru
                </option>
                {teacherOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Bobot tugas (%)" htmlFor="bobot_tugas" hint="Nilai akhir = bobot tugas + sisanya untuk kuis.">
              <Input id="bobot_tugas" name="bobot_tugas" type="number" min={0} max={100} defaultValue={50} />
            </Field>
          </ActionForm>
        </Sheet>
      </div>
    </>
  );
}
