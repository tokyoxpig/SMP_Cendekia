import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { CaretRight, ClipboardText, LockSimple, UploadSimple } from "@phosphor-icons/react/dist/ssr";
import { logActivity } from "@/lib/data/activity";
import { describeTypes } from "@/lib/submission-types";
import { PageTitle } from "@/components/emas/page-title";
import { requireRole } from "@/lib/auth/dal";
import { canSubmitTask, getStudentTasks } from "@/lib/data/student";
import { Sheet, Stabilo } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { AttachmentLinks } from "@/components/attachment-links";
import { SubmissionForm } from "@/components/student/submission-form";
import { submitTask } from "@/app/siswa/actions";
import { awaitingRevision, isLate } from "@/lib/types";
import { describeDue, formatDateTime, formatDuration, formatScore, isUrgent } from "@/lib/format";

export const metadata: Metadata = { title: "Tugas" };

// Satu baris tabel status: label di kiri, isi di kanan (bertumpuk di layar kecil)
function StatusRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-tinta-2">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

// Halaman tugas siswa (US-07): status pengumpulan, status penilaian, sisa waktu
// atau lama keterlambatan, dan waktu terakhir diubah. Nilai dan komentar yang
// disembunyikan guru sudah dikosongkan database sebelum sampai ke sini.
export default async function StudentTaskPage({ params, searchParams }: PageProps<"/siswa/tugas/[id]">) {
  const viewer = await requireRole("siswa");
  const { id } = await params;
  await logActivity("buka_tugas", id);
  const sp = await searchParams;
  const task = (await getStudentTasks(viewer.id)).find((t) => t.id === id);
  if (!task) notFound();

  const now = new Date();
  const sub = task.submission;
  const notOpen = new Date(task.opens_at) > now;
  const duePassed = new Date(task.due_at) < now;
  const revision = sub ? awaitingRevision(sub) : false;
  const canSubmit = canSubmitTask(task, now.getTime());
  const editing = canSubmit && sp.kirim === "1";
  const late = sub ? isLate(sub, task) : false;
  const due = describeDue(task.due_at, now);
  const base = `/siswa/tugas/${task.id}`;
  const comments = [
    sub?.note ? { who: "Catatanmu", text: sub.note } : null,
    sub?.feedback ? { who: "Guru", text: sub.feedback } : null,
  ].filter(Boolean) as { who: string; text: string }[];

  // Sisa waktu sebelum tenggat, atau lama keterlambatan
  let timing: ReactNode;
  if (notOpen) timing = <span>Dibuka {formatDateTime(task.opens_at)}</span>;
  else if (sub && !revision) {
    const diff = new Date(sub.first_submitted_at).getTime() - new Date(task.due_at).getTime();
    timing = late ? (
      <span className="text-merah">Dikumpulkan terlambat {formatDuration(diff)}</span>
    ) : (
      <span>Dikumpulkan {formatDuration(diff)} sebelum tenggat</span>
    );
  } else if (duePassed) timing = <span className="text-merah">Tenggat lewat {formatDuration(now.getTime() - new Date(task.due_at).getTime())}</span>;
  else timing = <span>Sisa waktu {formatDuration(new Date(task.due_at).getTime() - now.getTime())}</span>;

  return (
    <div className="grid max-w-4xl gap-6">
      {sp.terkirim ? (
        <FormMessage
          state={{
            success: late
              ? "Tugas terkirim, tetapi tercatat terlambat."
              : "Tugas terkirim. Kamu masih bisa menggantinya selama pengumpulan terbuka dan belum dinilai.",
          }}
        />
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
            <h2 className="text-[1.1875rem] font-extrabold">{sub ? "Ubah kiriman" : "Kirim tugas"}</h2>
            {revision ? (
              <p className="rounded-kontrol bg-(--emas-kuning-muda) px-4 py-3 text-sm">Guru mengembalikan jawabanmu untuk direvisi. Kirim ulang jawaban yang sudah diperbaiki.</p>
            ) : duePassed ? (
              <p className="rounded-kontrol bg-merah-muda px-4 py-3 text-sm text-merah">
                Tenggat sudah lewat. Tugas masih diterima, tetapi akan diberi label Terlambat.
              </p>
            ) : null}
            <p className="text-sm text-tinta-2">Jawaban yang diterima: {describeTypes(task.submission_types)}.</p>
            <SubmissionForm
              action={submitTask.bind(null, task.id)}
              taskId={task.id}
              types={task.submission_types}
              maxFiles={task.max_files}
              maxFileMb={task.max_file_mb}
              existing={sub ? { files: sub.files, link: sub.link_url, text: sub.text_answer, note: sub.note } : null}
              submitLabel={sub ? "Simpan perubahan" : "Kirim"}
              footer={
                <ButtonLink href={base} variant="kedua">
                  Batal
                </ButtonLink>
              }
            />
          </section>
        ) : canSubmit ? null : notOpen ? (
          <p className="text-tinta-2">Tugas ini belum dibuka. Tombol kirim tersedia mulai {formatDateTime(task.opens_at)}.</p>
        ) : task.exempt ? (
          <p className="text-tinta-2">Kamu dibebaskan dari tugas ini oleh guru. Tugas ini tidak dihitung di rekap nilaimu.</p>
        ) : null}

        <section className="grid gap-3">
          <h2 className="text-[1.1875rem] font-extrabold">Status pengumpulan</h2>
          <dl className="divide-y divide-garis border-y border-garis">
            <StatusRow label="Status pengumpulan">
              {task.exempt ? (
                <span>Dibebaskan</span>
              ) : sub ? (
                <span className="flex flex-wrap items-center gap-2">
                  {revision ? "Dikembalikan untuk revisi" : "Sudah dikirim untuk dinilai"}
                  {late ? <StatusChip tone="merah">Terlambat</StatusChip> : <StatusChip tone="sukses">Tepat waktu</StatusChip>}
                </span>
              ) : duePassed && !task.allow_late ? (
                <span className="text-merah">Tidak dikumpulkan. Tugas ini ditutup setelah tenggat.</span>
              ) : (
                <span className="text-tinta-2">Belum ada kiriman</span>
              )}
            </StatusRow>
            <StatusRow label="Status penilaian">
              {sub?.graded_at ? (
                <span className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">Sudah dinilai</span>
                  <span className="angka font-display text-xl font-extrabold">{formatScore(sub.score)}</span>
                  <span className="inline-flex items-center gap-1 text-sm text-tinta-2">
                    <LockSimple aria-hidden className="size-4" /> Kiriman terkunci
                  </span>
                </span>
              ) : sub?.dinilai ? (
                <span className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">Sudah dinilai</span>
                  <span className="text-sm text-tinta-2">Nilai belum ditampilkan guru.</span>
                  <span className="inline-flex items-center gap-1 text-sm text-tinta-2">
                    <LockSimple aria-hidden className="size-4" /> Kiriman terkunci
                  </span>
                </span>
              ) : (
                <span className="font-semibold">Belum dinilai</span>
              )}
            </StatusRow>
            <StatusRow label="Waktu">{timing}</StatusRow>
            <StatusRow label="Terakhir diubah">
              <span className="angka">{sub ? formatDateTime(sub.submitted_at) : "-"}</span>
            </StatusRow>
            {sub ? (
              <StatusRow label="Jawaban">
                <div className="grid gap-2">
                  {sub.files.map((f) => (
                    <AttachmentLinks key={f.path} bucket="tugas" path={f.path} name={f.name} size={f.size} />
                  ))}
                  {sub.link_url ? <AttachmentLinks bucket="tugas" link={sub.link_url} /> : null}
                  {sub.text_answer ? <p className="max-w-[68ch] whitespace-pre-line rounded-kontrol bg-lembar-2 px-3 py-2 text-sm">{sub.text_answer}</p> : null}
                </div>
              </StatusRow>
            ) : null}
            <StatusRow label="Komentar">
              {comments.length ? (
                <details className="group" open={revision}>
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

        {/* Tombol kirim sesudah status: siswa membaca keadaan tugas dulu, lalu bertindak */}
        {canSubmit && !editing ? (
          <ButtonLink href={`${base}?kirim=1`} className="w-full sm:w-auto sm:justify-self-start">
            <UploadSimple aria-hidden /> {revision ? "Kirim revisi" : sub ? "Ubah kiriman" : "Kirim tugas"}
          </ButtonLink>
        ) : null}
      </Sheet>
    </div>
  );
}
