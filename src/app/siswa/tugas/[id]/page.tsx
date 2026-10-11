import type { Metadata } from "next";
import { logActivity } from "@/lib/data/activity";
import { ALL_SUBMISSION_TYPES, describeTypes } from "@/lib/submission-types";
import { ClipboardText } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { CaretRight, LockSimple, UploadSimple } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentTasks } from "@/lib/data/student";
import { Sheet, Stabilo } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { Field, Textarea } from "@/components/ui/field";
import { AttachmentLinks } from "@/components/attachment-links";
import { FileOrLinkField, UploadForm } from "@/components/upload-form";
import { submitTask } from "@/app/siswa/actions";
import { describeDue, formatDateTime, formatScore, isUrgent } from "@/lib/format";

export const metadata: Metadata = { title: "Tugas" };

// Satu baris tabel status: label di kiri, isi di kanan (bertumpuk di layar kecil)
function StatusRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-0 sm:p-0">
      <dt className="text-sm text-tinta-2 sm:border-r sm:border-garis sm:px-4 sm:py-3.5">{label}</dt>
      <dd className="text-[0.9375rem] sm:px-4 sm:py-3.5">{children}</dd>
    </div>
  );
}

export default async function StudentTaskPage({ params, searchParams }: PageProps<"/siswa/tugas/[id]">) {
  const viewer = await requireRole("siswa");
  const { id } = await params;
  await logActivity("buka_tugas", id);
  const sp = await searchParams;
  const task = (await getStudentTasks(viewer.id)).find((t) => t.id === id);
  if (!task) notFound();

  const now = new Date();
  const sub = task.submission;
  const duePassed = new Date(task.due_at) < now;
  const graded = Boolean(sub?.graded_at);
  const canSubmit = !graded && (!duePassed || task.allow_late);
  const editing = canSubmit && sp.kirim === "1";
  const due = describeDue(task.due_at, now);
  const base = `/siswa/tugas/${task.id}`;
  const comments = [
    sub?.note ? { who: "Catatanmu", text: sub.note } : null,
    sub?.feedback ? { who: "Guru", text: sub.feedback } : null,
  ].filter(Boolean) as { who: string; text: string }[];

  return (
    <div className="grid gap-6">
      {sp.terkirim ? (
        <FormMessage state={{ success: sub?.is_late ? "Tugas terkirim, tetapi tercatat terlambat." : "Tugas terkirim. Kamu masih bisa menggantinya sebelum tenggat." }} />
      ) : null}

      <PageTitle
        icon={<ClipboardText aria-hidden weight="fill" />}
        title={task.title}
        crumbs={[{ href: "/siswa/mapel", label: "Mata pelajaran" }, { href: `/siswa/mapel/${task.ta_id}`, label: task.course.subject.nama }, { label: "Tugas" }]}
        description={
          <span className="angka">
            <strong className="text-tinta">Tenggat:</strong> {formatDateTime(task.due_at)} ({!sub && isUrgent(task.due_at, now) ? <Stabilo>{due}</Stabilo> : due})
          </span>
        }
      />

      {task.instructions || task.file_path || task.link_url ? (
        <section className="grid gap-3">
          {task.instructions ? <p className="max-w-[68ch] whitespace-pre-line leading-relaxed">{task.instructions}</p> : null}
          <AttachmentLinks bucket="materi" path={task.file_path} name={task.file_name} link={task.link_url} />
        </section>
      ) : null}

      <Sheet className="grid gap-5 p-4 sm:p-6">
        {editing ? (
          <section className="grid gap-4">
            <h2 className="font-display text-xl font-bold">{sub ? "Ubah kiriman" : "Kirim tugas"}</h2>
            {duePassed ? (
              <p className="rounded-kontrol bg-merah-muda px-4 py-3 text-sm text-merah">
                Tenggat sudah lewat. Tugas masih diterima, tetapi akan diberi label Terlambat.
              </p>
            ) : null}
            <UploadForm
              action={submitTask.bind(null, task.id)}
              bucket="tugas"
              pathPrefix={`${task.id}/${viewer.id}`}
              submitLabel={sub ? "Simpan perubahan" : "Kirim"}
              pendingLabel="Mengirim..."
              footer={
                <ButtonLink href={base} variant="kedua">
                  Batal
                </ButtonLink>
              }
            >
              <FileOrLinkField
                required
                legend={`Jawaban (${describeTypes(task.submission_types ?? ALL_SUBMISSION_TYPES)})`}
                types={task.submission_types ?? ALL_SUBMISSION_TYPES}
                existingFile={sub?.file_path ? { name: sub.file_name ?? "Berkas", size: sub.file_size } : null}
                existingLink={sub?.link_url}
              />
              <Field label="Catatan untuk guru (opsional)" htmlFor="note">
                <Textarea id="note" name="note" rows={2} maxLength={500} defaultValue={sub?.note ?? ""} className="min-h-20" />
              </Field>
            </UploadForm>
          </section>
        ) : canSubmit ? (
          <ButtonLink href={`${base}?kirim=1`} className="justify-self-start">
            <UploadSimple aria-hidden /> {sub ? "Ubah kiriman" : "Kirim tugas"}
          </ButtonLink>
        ) : null}

        <section className="grid gap-3">
          <h2 className="font-display text-xl font-bold">Status pengumpulan</h2>
          <dl className="divide-y divide-garis overflow-hidden rounded-panel border border-garis">
            <StatusRow label="Status pengumpulan">
              {sub ? (
                <span className="flex flex-wrap items-center gap-2">
                  Sudah dikirim untuk dinilai
                  {sub.is_late ? <StatusChip tone="merah">Terlambat</StatusChip> : <StatusChip tone="sukses">Tepat waktu</StatusChip>}
                </span>
              ) : duePassed && !task.allow_late ? (
                <span className="text-merah">Tidak dikumpulkan. Tugas ini tidak menerima pengumpulan terlambat.</span>
              ) : (
                <span className="text-tinta-2">Belum ada kiriman</span>
              )}
            </StatusRow>
            <StatusRow label="Status penilaian">
              {graded && sub ? (
                <span className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">Sudah dinilai</span>
                  <span className="angka font-display text-xl font-extrabold">{formatScore(sub.score)}</span>
                  <span className="inline-flex items-center gap-1 text-sm text-tinta-2">
                    <LockSimple aria-hidden className="size-4" /> Kiriman terkunci
                  </span>
                </span>
              ) : (
                <span className="font-semibold">Belum dinilai</span>
              )}
            </StatusRow>
            <StatusRow label="Terakhir diubah">
              <span className="angka">{sub ? formatDateTime(sub.submitted_at) : "-"}</span>
            </StatusRow>
            {sub ? (
              <StatusRow label="Berkas kiriman">
                <AttachmentLinks bucket="tugas" path={sub.file_path} name={sub.file_name} size={sub.file_size} link={sub.link_url} />
              </StatusRow>
            ) : null}
            <StatusRow label="Komentar">
              {comments.length ? (
                <details className="group">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-biru hover:underline [&::-webkit-details-marker]:hidden">
                    <CaretRight aria-hidden className="size-4 transition-transform duration-150 group-open:rotate-90" />
                    Komentar ({comments.length})
                  </summary>
                  <ul className="mt-2 grid gap-2">
                    {comments.map((c) => (
                      <li key={c.who} className="rounded-kontrol bg-lembar-2 px-3 py-2 text-sm">
                        <span className="font-semibold">{c.who}: </span>
                        <span className="whitespace-pre-line">{c.text}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <span className="text-tinta-2">Komentar (0)</span>
              )}
            </StatusRow>
          </dl>
        </section>
      </Sheet>
    </div>
  );
}
