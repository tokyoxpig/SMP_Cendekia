import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LockSimple } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentTasks } from "@/lib/data/student";
import { BackLink, SectionTitle, Sheet, Stabilo } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { Field, Textarea } from "@/components/ui/field";
import { AttachmentLinks } from "@/components/attachment-links";
import { FileOrLinkField, UploadForm } from "@/components/upload-form";
import { subjectStyle } from "@/components/subject";
import { submitTask } from "@/app/siswa/actions";
import { describeDue, formatDateTime, formatScore, isUrgent } from "@/lib/format";

export const metadata: Metadata = { title: "Tugas" };

export default async function StudentTaskPage({ params, searchParams }: PageProps<"/siswa/tugas/[id]">) {
  const viewer = await requireRole("siswa");
  const { id } = await params;
  const sp = await searchParams;
  const task = (await getStudentTasks(viewer.id)).find((t) => t.id === id);
  if (!task) notFound();

  const now = new Date();
  const sub = task.submission;
  const duePassed = new Date(task.due_at) < now;
  const graded = Boolean(sub?.graded_at);
  const canSubmit = !graded && (!duePassed || task.allow_late);
  const due = describeDue(task.due_at, now);

  return (
    <div className="grid max-w-3xl gap-6">
      <BackLink href="/siswa/tugas">Tugas</BackLink>
      {sp.terkirim ? (
        <FormMessage state={{ success: sub?.is_late ? "Tugas terkirim, tetapi tercatat terlambat." : "Tugas terkirim. Kamu masih bisa menggantinya sebelum tenggat." }} />
      ) : null}

      <header className="tab-mapel grid gap-1 pl-4" style={subjectStyle(task.course.subject.color)}>
        <p className="text-sm text-tinta-2">{task.course.subject.nama}</p>
        <h1 className="font-display text-2xl font-extrabold">{task.title}</h1>
        <p className="angka text-tinta-2">
          Tenggat {formatDateTime(task.due_at)} (
          {!sub && isUrgent(task.due_at, now) ? <Stabilo>{due}</Stabilo> : due})
        </p>
      </header>

      {task.instructions || task.file_path || task.link_url ? (
        <section className="grid gap-3">
          {task.instructions ? <p className="max-w-[68ch] whitespace-pre-line leading-relaxed">{task.instructions}</p> : null}
          <AttachmentLinks bucket="materi" path={task.file_path} name={task.file_name} link={task.link_url} />
        </section>
      ) : null}

      {graded && sub ? (
        <Sheet className="grid gap-2 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Nilai</h2>
            <span className="angka font-display text-3xl font-extrabold">{formatScore(sub.score)}</span>
          </div>
          {sub.feedback ? (
            <p className="whitespace-pre-line">
              <span className="text-tinta-2">Catatan guru: </span>
              {sub.feedback}
            </p>
          ) : null}
        </Sheet>
      ) : null}

      {sub ? (
        <section>
          <SectionTitle>Jawabanmu</SectionTitle>
          <Sheet className="grid gap-3 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="angka flex-1 text-sm text-tinta-2">Dikumpulkan {formatDateTime(sub.submitted_at)}</p>
              {sub.is_late ? <StatusChip tone="merah">Terlambat</StatusChip> : <StatusChip tone="sukses">Tepat waktu</StatusChip>}
            </div>
            <AttachmentLinks bucket="tugas" path={sub.file_path} name={sub.file_name} size={sub.file_size} link={sub.link_url} />
            {sub.note ? <p className="text-sm">Catatanmu: {sub.note}</p> : null}
            {graded ? (
              <p className="flex items-center gap-2 text-sm text-tinta-2">
                <LockSimple aria-hidden className="size-4" /> Sudah dinilai, jawaban terkunci.
              </p>
            ) : null}
          </Sheet>
        </section>
      ) : null}

      {canSubmit ? (
        <section>
          <SectionTitle>{sub ? "Ganti jawaban" : "Kumpulkan tugas"}</SectionTitle>
          {duePassed ? (
            <p className="mb-3 rounded-kontrol bg-merah-muda px-4 py-3 text-sm text-merah">
              Tenggat sudah lewat. Tugas masih diterima, tetapi akan diberi label Terlambat.
            </p>
          ) : null}
          <Sheet className="p-5">
            <UploadForm
              action={submitTask.bind(null, task.id)}
              bucket="tugas"
              pathPrefix={`${task.id}/${viewer.id}`}
              submitLabel={sub ? "Kirim jawaban baru" : "Kumpulkan"}
              pendingLabel="Mengirim..."
            >
              <FileOrLinkField
                required
                legend="Jawaban"
                existingFile={sub?.file_path ? { name: sub.file_name ?? "Berkas", size: sub.file_size } : null}
                existingLink={sub?.link_url}
              />
              <Field label="Catatan untuk guru (opsional)" htmlFor="note">
                <Textarea id="note" name="note" rows={2} maxLength={500} defaultValue={sub?.note ?? ""} className="min-h-20" />
              </Field>
            </UploadForm>
          </Sheet>
        </section>
      ) : !sub && duePassed ? (
        <p className="rounded-kontrol bg-merah-muda px-4 py-3 text-merah">
          Tenggat sudah lewat dan tugas ini tidak menerima pengumpulan terlambat.
        </p>
      ) : null}
    </div>
  );
}
