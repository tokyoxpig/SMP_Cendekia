import type { Metadata } from "next";
import { ALL_SUBMISSION_TYPES, describeTypes } from "@/lib/submission-types";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { BackLink, SectionTitle, Sheet, Stabilo } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Textarea } from "@/components/ui/field";
import { AttachmentLinks } from "@/components/attachment-links";
import { gradeSubmission } from "@/app/guru/actions";
import { describeDue, formatDateTime, formatScore, isUrgent } from "@/lib/format";
import type { Submission, Task } from "@/lib/types";

export const metadata: Metadata = { title: "Penilaian tugas" };

export default async function TeacherTaskPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/tugas/[id]">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").select("*").eq("id", id).eq("ta_id", taId).maybeSingle();
  if (!data) notFound();
  const task = data as Task;
  const course = await getCourse(taId);
  const [roster, { data: subsData }] = await Promise.all([
    getClassRoster(course.class.id),
    supabase.from("submissions").select("*").eq("task_id", id),
  ]);
  const subs = new Map(((subsData ?? []) as Submission[]).map((s) => [s.student_id, s]));
  const now = new Date();
  const duePassed = new Date(task.due_at) < now;

  // Urutan: belum dinilai dulu, lalu sudah dinilai, lalu yang belum mengumpulkan
  const rank = (studentId: string) => {
    const s = subs.get(studentId);
    if (!s) return 2;
    return s.graded_at ? 1 : 0;
  };
  const ordered = [...roster].sort((a, b) => rank(a.id) - rank(b.id) || a.full_name.localeCompare(b.full_name, "id"));
  const submitted = roster.filter((s) => subs.has(s.id)).length;
  const graded = roster.filter((s) => subs.get(s.id)?.graded_at).length;
  const due = describeDue(task.due_at, now);

  return (
    <section className="grid gap-6">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Beranda kelas</BackLink>
      {sp.baru ? <FormMessage state={{ success: "Tugas dibuat. Siswa di kelas ini sudah bisa melihatnya." }} /> : null}

      <Sheet className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2 className="font-display text-xl font-bold">{task.title}</h2>
            <p className="angka text-tinta-2">
              Tenggat {formatDateTime(task.due_at)} ({isUrgent(task.due_at, now) ? <Stabilo>{due}</Stabilo> : due})
            </p>
            <p className="text-sm text-tinta-2">
              {task.allow_late ? "Pengumpulan terlambat tetap diterima dengan label." : "Pengumpulan setelah tenggat ditolak."}
              {!task.is_published ? " Masih draf, belum terlihat siswa." : ""}
            </p>
            <p className="text-sm text-tinta-2">
              Format pengumpulan: <span className="font-medium text-tinta">{describeTypes(task.submission_types ?? ALL_SUBMISSION_TYPES)}</span>
            </p>
          </div>
          <ButtonLink href={`/guru/kelas/${taId}/tugas/${id}/ubah`} variant="kedua" size="sm">
            Ubah tugas
          </ButtonLink>
        </div>
        {task.instructions ? <p className="mt-4 whitespace-pre-line">{task.instructions}</p> : null}
        <div className="mt-4">
          <AttachmentLinks bucket="materi" path={task.file_path} name={task.file_name} link={task.link_url} />
        </div>
        <p className="angka mt-4 border-t border-garis pt-3 text-sm text-tinta-2">
          {submitted} dari {roster.length} siswa mengumpulkan · {graded} sudah dinilai
        </p>
      </Sheet>

      <div>
        <SectionTitle>Pengumpulan siswa</SectionTitle>
        {roster.length === 0 ? (
          <p className="text-tinta-2">Belum ada siswa di kelas ini.</p>
        ) : (
          <div className="grid gap-3">
            {ordered.map((student) => {
              const s = subs.get(student.id);
              return (
                <Sheet key={student.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 flex-1 font-medium">{student.full_name}</p>
                    {!s ? (
                      duePassed ? <StatusChip tone="merah">Belum mengumpulkan</StatusChip> : <StatusChip>Belum mengumpulkan</StatusChip>
                    ) : (
                      <>
                        {s.is_late ? <StatusChip tone="merah">Terlambat</StatusChip> : null}
                        {s.graded_at ? (
                          <StatusChip tone="sukses">Nilai {formatScore(s.score)}</StatusChip>
                        ) : (
                          <StatusChip tone="stabilo">Belum dinilai</StatusChip>
                        )}
                      </>
                    )}
                  </div>
                  {s ? (
                    <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                      <div className="grid content-start gap-2">
                        <p className="angka text-sm text-tinta-2">Dikumpulkan {formatDateTime(s.submitted_at)}</p>
                        <AttachmentLinks bucket="tugas" path={s.file_path} name={s.file_name} size={s.file_size} link={s.link_url} />
                        {s.note ? <p className="text-sm">Catatan siswa: {s.note}</p> : null}
                      </div>
                      <ActionForm
                        action={gradeSubmission.bind(null, s.id)}
                        submitLabel={s.graded_at ? "Perbarui nilai" : "Simpan nilai"}
                        submitVariant={s.graded_at ? "kedua" : "utama"}
                        submitSize="sm"
                        className="grid gap-3"
                      >
                        <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3">
                          <Field label="Nilai" htmlFor={`score-${s.id}`}>
                            <Input id={`score-${s.id}`} name="score" inputMode="decimal" defaultValue={s.score ?? ""} placeholder="0-100" className="angka" />
                          </Field>
                          <Field label="Umpan balik" htmlFor={`feedback-${s.id}`}>
                            <Textarea id={`feedback-${s.id}`} name="feedback" rows={2} defaultValue={s.feedback ?? ""} className="min-h-11" />
                          </Field>
                        </div>
                      </ActionForm>
                    </div>
                  ) : null}
                </Sheet>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
