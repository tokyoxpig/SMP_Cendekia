import type { Metadata } from "next";
import { CaretDown, ChalkboardTeacher, Scales } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { subjectStyle } from "@/components/subject";
import { deleteAssignment, duplicateAssignments, saveAssignment } from "@/app/admin/actions";
import { AddAssignment } from "./add-assignment";

const ROMAN: Record<number, string> = { 7: "VII", 8: "VIII", 9: "IX" };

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
    supabase.from("classes").select("id, nama, tingkat").eq("semester_id", semester.id).is("deleted_at", null).order("nama"),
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
  const teacherName = new Map(teacherOptions.map((t) => [t.id, t.full_name]));
  const selectedClass = typeof params.kelas === "string" ? params.kelas : "";
  const classList = classes ?? [];
  const byLevel = [7, 8, 9].map((t) => ({ tingkat: t, classes: classList.filter((c) => c.tingkat === t) }));
  // Jenjang yang terbuka: kelas yang dipilih lewat ?kelas=, atau jenjang pertama yang punya kelas
  const openLevel = classList.find((c) => c.id === selectedClass)?.tingkat ?? byLevel.find((g) => g.classes.length)?.tingkat ?? 7;

  return (
    <>
      <PageHeader
        title="Guru pengampu"
        description="Tentukan mata pelajaran apa saja yang diajarkan di setiap kelas dan siapa gurunya. Guru hanya melihat mata pelajaran dan kelas yang diampunya."
      />
      {classList.length === 0 ? (
        <EmptyState icon={<ChalkboardTeacher />} title="Belum ada kelas" action={<ButtonLink href="/admin/kelas">Atur kelas</ButtonLink>}>
          Buat kelas terlebih dahulu.
        </EmptyState>
      ) : (
        <div className="grid gap-5">
          <AddAssignment
            classes={classList.map((c) => ({ id: c.id, label: c.nama, tingkat: c.tingkat }))}
            subjects={(subjects ?? []).map((x) => ({ id: x.id, label: x.nama }))}
            teachers={teacherOptions.map((t) => ({ id: t.id, label: t.full_name }))}
            levels={byLevel.filter((g) => g.classes.length).map((g) => g.tingkat)}
            defaultClass={selectedClass || undefined}
          />

          {/* Satu jenjang satu lipatan; name yang sama membuat hanya satu yang terbuka */}
          <div className="grid gap-3">
            {byLevel.map((group) => {
              const total = rows.filter((r) => group.classes.some((c) => c.id === r.class_id)).length;
              return (
                <details key={group.tingkat} name="jenjang-pengampu" open={group.tingkat === openLevel} className="group/jenjang rounded-md border border-garis bg-lembar">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="font-display text-base font-bold uppercase tracking-wide text-tinta sm:text-[1.0625rem]">Kelas {ROMAN[group.tingkat]}</span>
                      <span className="angka text-sm text-tinta-2">
                        {group.classes.length ? `${group.classes.length} kelas · ${total} pengampu` : "Belum ada kelas"}
                      </span>
                    </span>
                    <CaretDown aria-hidden className="size-4 shrink-0 text-tinta-2 transition-transform duration-150 group-open/jenjang:rotate-180" />
                  </summary>
                  <div className="grid gap-6 border-t border-garis px-4 py-4 sm:px-5">
                    {group.classes.length === 0 ? (
                      <p className="text-sm text-tinta-2">Belum ada kelas {ROMAN[group.tingkat]} di semester ini.</p>
                    ) : (
                      group.classes.map((c) => {
                        const list = rows.filter((r) => r.class_id === c.id).sort((a, b) => a.subject.nama.localeCompare(b.subject.nama, "id"));
                        const siblings = group.classes.filter((x) => x.id !== c.id);
                        return (
                          <section key={c.id} id={`kelas-${c.id}`} className="grid gap-2">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <h3 className="font-display text-lg font-bold text-tinta">
                                {c.nama} <span className="angka text-sm font-normal text-tinta-2">· {list.length} mata pelajaran</span>
                              </h3>
                              {list.length && siblings.length ? (
                                <ActionForm
                                  action={duplicateAssignments.bind(null, c.id)}
                                  submitLabel="Salin ke kelas setingkat"
                                  submitVariant="kedua"
                                  submitSize="sm"
                                  className="grid justify-items-end gap-1"
                                  confirmTitle={`Salin pengampu ${c.nama}?`}
                                  confirmText={`${list.length} mata pelajaran beserta gurunya disalin ke ${siblings.map((x) => x.nama).join(", ")}. Mata pelajaran yang sudah ada di kelas tujuan tidak ditimpa.`}
                                  confirmLabel="Salin"
                                />
                              ) : null}
                            </div>
                            {list.length === 0 ? (
                              <p className="rounded-md border border-dashed border-garis-kuat px-4 py-3 text-sm text-tinta-2">Belum ada mata pelajaran di kelas ini.</p>
                            ) : (
                              <ul className="divide-y divide-garis border-y border-garis">
                                {list.map((a) => (
                                  <li key={a.id}>
                                    <details className="group/mapel">
                                      <summary className="grid cursor-pointer list-none gap-1.5 py-4 [&::-webkit-details-marker]:hidden">
                                        <span className="flex items-center gap-2 font-semibold text-tinta" style={subjectStyle(a.subject.color)}>
                                          <span aria-hidden className="size-2.5 rounded-full bg-(--warna-mapel)" />
                                          {a.subject.nama}
                                        </span>
                                        <span className={teacherName.has(a.teacher_id) ? "text-[0.8125rem] font-semibold text-tinta" : "text-[0.8125rem] font-semibold text-merah"}>
                                          Pengampu: {teacherName.get(a.teacher_id) ?? "guru nonaktif"}
                                        </span>
                                        <span className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3">
                                          <span aria-hidden className="grid size-8 place-items-center rounded-md border border-garis text-tinta-2">
                                            <Scales className="size-[18px]" />
                                          </span>
                                          <span className="angka text-sm font-medium text-tinta">
                                            Tugas {a.bobot_tugas}% · Kuis {100 - a.bobot_tugas}%
                                          </span>
                                          <span className={buttonClass("kedua", "sm", "text-[0.75rem] uppercase tracking-wide")}>
                                            <span className="group-open/mapel:hidden">Ubah</span>
                                            <span className="hidden group-open/mapel:inline">Tutup</span>
                                          </span>
                                        </span>
                                      </summary>
                                      <div className="mb-4 rounded-md border border-garis bg-lembar-2 px-4 py-4">
                                        <ActionForm action={saveAssignment.bind(null, a.id)} submitLabel="Simpan" submitSize="sm">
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
                                        <div className="mt-3">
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
                                  </li>
                                ))}
                              </ul>
                            )}
                          </section>
                        );
                      })
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
