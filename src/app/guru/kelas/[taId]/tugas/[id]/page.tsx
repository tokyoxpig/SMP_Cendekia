import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { describeTypes } from "@/lib/submission-types";
import { db, requireRole } from "@/lib/auth/dal";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { BackLink, SectionTitle, Sheet, Stabilo } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Textarea } from "@/components/ui/field";
import { AttachmentLinks } from "@/components/attachment-links";
import { gradeSubmission, returnSubmission, setTaskExemption, setTaskScoresVisible } from "@/app/guru/actions";
import { describeDue, formatDateTime, formatDuration, formatScore, isUrgent } from "@/lib/format";
import { awaitingRevision, isLate, type Task } from "@/lib/types";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Penilaian tugas" };

const FILTERS = [
  { value: "", label: "Semua" },
  { value: "belum-dinilai", label: "Belum dinilai" },
  { value: "dinilai", label: "Sudah dinilai" },
  { value: "belum-mengumpulkan", label: "Belum mengumpulkan" },
] as const;

// Pesan setelah aksi penilaian (dibawa lewat alamat, lihat backToGrading)
const INFO: Record<string, string> = {
  dinilai: "Nilai tersimpan. Jawaban siswa kini terkunci.",
  "nilai-kosong": "Nilai dikosongkan.",
  dikembalikan: "Jawaban dikembalikan untuk revisi. Siswa bisa mengirim ulang.",
  dibebaskan: "Siswa dibebaskan dari tugas ini.",
  "bebas-batal": "Pembebasan dibatalkan. Tugas kembali dihitung.",
};

type Row = {
  id: string;
  student_id: string;
  link_url: string | null;
  text_answer: string | null;
  note: string | null;
  first_submitted_at: string;
  submitted_at: string;
  returned_at: string | null;
  score: number | null;
  feedback: string | null;
  graded_at: string | null;
  submission_files: { file_path: string; file_name: string; file_size: number }[];
};

// Penilaian tugas (US-06): daftar pengumpulan satu kelas dengan filter, nilai
// 0-100 dan komentar, Kembalikan untuk Revisi, Bebaskan, dan visibilitas nilai.
export default async function TeacherTaskPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/tugas/[id]">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.value === sp.saring)?.value ?? "";
  const [data] = await db((tx) => tx.tasks.findMany({ where: { id, ta_id: taId } }));
  if (!data) notFound();
  const task = data as unknown as Task;
  const course = await getCourse(taId);
  const [roster, [subsData, exemptData]] = await Promise.all([
    getClassRoster(course.class.id),
    db((tx) =>
      Promise.all([
        tx.submissions.findMany({
          where: { task_id: id },
          select: {
            id: true, student_id: true, link_url: true, text_answer: true, note: true, first_submitted_at: true, submitted_at: true,
            returned_at: true, score: true, feedback: true, graded_at: true,
            submission_files: { select: { file_path: true, file_name: true, file_size: true }, orderBy: { created_at: "asc" } },
          },
        }),
        tx.task_exemptions.findMany({ where: { task_id: id }, select: { student_id: true } }),
      ]),
    ),
  ]);
  const subs = new Map((subsData as unknown as Row[]).map((s) => [s.student_id, s]));
  const exempt = new Set(exemptData.map((e) => e.student_id));
  const now = new Date();
  const duePassed = new Date(task.due_at) < now;

  // Belum dinilai = sudah mengumpulkan, belum dinilai, dan tidak sedang menunggu revisi siswa
  const state = (studentId: string) => {
    const s = subs.get(studentId);
    if (exempt.has(studentId)) return "dibebaskan";
    if (!s) return "belum-mengumpulkan";
    if (s.graded_at) return "dinilai";
    return awaitingRevision(s) ? "revisi" : "belum-dinilai";
  };
  const rank = { "belum-dinilai": 0, revisi: 1, dinilai: 2, "belum-mengumpulkan": 3, dibebaskan: 4 } as const;
  const ordered = [...roster]
    .filter((s) => !filter || state(s.id) === filter)
    .sort((a, b) => rank[state(a.id)] - rank[state(b.id)] || a.full_name.localeCompare(b.full_name, "id"));
  const counts = {
    submitted: roster.filter((s) => subs.has(s.id)).length,
    graded: roster.filter((s) => state(s.id) === "dinilai").length,
    pending: roster.filter((s) => state(s.id) === "belum-dinilai").length,
  };
  const due = describeDue(task.due_at, now);
  const base = `/guru/kelas/${taId}/tugas/${id}`;
  const here = filter ? `${base}?saring=${filter}` : base;
  const info = typeof sp.info === "string" ? INFO[sp.info] : undefined;
  const back = <input type="hidden" name="kembali" value={here} />;

  return (
    <section className="grid gap-6">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Beranda kelas</BackLink>
      {sp.baru ? <FormMessage state={{ success: "Tugas dibuat. Siswa di kelas ini melihatnya mulai tanggal buka." }} /> : null}
      {info ? <FormMessage state={{ success: info }} /> : null}

      <Sheet className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2 className="font-display text-xl font-bold">{task.title}</h2>
            <p className="angka text-tinta-2">
              Dibuka {formatDateTime(task.opens_at)} · Tenggat {formatDateTime(task.due_at)} ({isUrgent(task.due_at, now) ? <Stabilo>{due}</Stabilo> : due})
            </p>
            <p className="text-sm text-tinta-2">
              {task.allow_late ? "Terima terlambat dengan label Terlambat." : "Ditutup setelah tenggat."}
              {!task.is_published ? " Masih draf, belum terlihat siswa." : ""}
            </p>
            <p className="text-sm text-tinta-2">
              Jenis pengumpulan: <span className="font-medium text-tinta">{describeTypes(task.submission_types)}</span>
              {task.submission_types.some((t) => t !== "tautan" && t !== "teks") ? ` · maks. ${task.max_files} berkas × ${task.max_file_mb} MB` : ""}
            </p>
          </div>
          <ButtonLink href={`${base}/ubah`} variant="kedua" size="sm">
            Ubah tugas
          </ButtonLink>
        </div>
        {task.instructions ? <p className="mt-4 whitespace-pre-line">{task.instructions}</p> : null}
        <div className="mt-4">
          <AttachmentLinks bucket="materi" path={task.file_path} name={task.file_name} link={task.link_url} />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-garis pt-3">
          <p className="angka text-sm text-tinta-2">
            {counts.submitted} dari {roster.length} siswa mengumpulkan · {counts.graded} sudah dinilai · {counts.pending} belum dinilai
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">
              Nilai & komentar: <strong>{task.nilai_tampil ? "terlihat siswa" : "disembunyikan"}</strong>
            </span>
            <ActionForm toast
              action={setTaskScoresVisible.bind(null, taId, id, !task.nilai_tampil)}
              submitLabel={task.nilai_tampil ? "Sembunyikan" : "Tampilkan ke siswa"}
              submitVariant="kedua"
              submitSize="sm"
              className="grid gap-1"
            />
          </div>
        </div>
      </Sheet>

      <div>
        <SectionTitle>Pengumpulan siswa</SectionTitle>
        <nav aria-label="Saring pengumpulan" className="mb-3 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={f.value ? `${base}?saring=${f.value}` : base}
              aria-current={filter === f.value ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full md:min-h-9 border px-3.5 text-sm",
                filter === f.value ? "border-biru bg-biru text-on-biru" : "border-garis-kuat bg-lembar text-tinta-2 hover:text-tinta",
              )}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        {roster.length === 0 ? (
          <p className="text-tinta-2">Belum ada siswa di kelas ini.</p>
        ) : ordered.length === 0 ? (
          <p className="text-tinta-2">Tidak ada pengumpulan untuk saringan ini.</p>
        ) : (
          <div className="grid gap-3">
            {ordered.map((student) => {
              const s = subs.get(student.id);
              const st = state(student.id);
              const late = s ? isLate(s, task) : false;
              return (
                <Sheet key={student.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 flex-1 font-medium">{student.full_name}</p>
                    {st === "dibebaskan" ? <StatusChip>Dibebaskan</StatusChip> : null}
                    {st === "belum-mengumpulkan" ? (
                      duePassed ? <StatusChip tone="merah">Belum mengumpulkan</StatusChip> : <StatusChip>Belum mengumpulkan</StatusChip>
                    ) : null}
                    {s && late ? <StatusChip tone="merah">Terlambat</StatusChip> : null}
                    {st === "revisi" ? <StatusChip tone="stabilo">Menunggu revisi siswa</StatusChip> : null}
                    {st === "dinilai" && s ? <StatusChip tone="sukses">Nilai {formatScore(s.score)}</StatusChip> : null}
                    {st === "belum-dinilai" ? <StatusChip tone="stabilo">Belum dinilai</StatusChip> : null}
                    <ActionForm toast
                      action={setTaskExemption.bind(null, id, student.id, st !== "dibebaskan")}
                      submitLabel={st === "dibebaskan" ? "Batalkan pembebasan" : "Bebaskan"}
                      submitVariant="polos"
                      submitSize="sm"
                      className="grid gap-1"
                      confirmTitle={st === "dibebaskan" ? undefined : `Bebaskan ${student.full_name}?`}
                      confirmText={st === "dibebaskan" ? undefined : "Tugas ini tidak dihitung di rekap siswa tersebut, misalnya karena sakit lama."}
                      confirmLabel="Bebaskan"
                    >
                      {back}
                    </ActionForm>
                  </div>
                  {s ? (
                    <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                      <div className="grid content-start gap-2">
                        <p className="angka text-sm text-tinta-2">
                          Pertama dikumpulkan {formatDateTime(s.first_submitted_at)}
                          {late ? ` (terlambat ${formatDuration(new Date(s.first_submitted_at).getTime() - new Date(task.due_at).getTime())})` : ""}
                          {s.submitted_at !== s.first_submitted_at ? ` · terakhir diubah ${formatDateTime(s.submitted_at)}` : ""}
                        </p>
                        {s.submission_files.map((f) => (
                          <AttachmentLinks key={f.file_path} bucket="tugas" path={f.file_path} name={f.file_name} size={f.file_size} />
                        ))}
                        {s.link_url ? <AttachmentLinks bucket="tugas" link={s.link_url} /> : null}
                        {s.text_answer ? (
                          <p className="max-h-64 overflow-y-auto whitespace-pre-line rounded-kontrol bg-lembar-2 px-3 py-2 text-sm">{s.text_answer}</p>
                        ) : null}
                        {s.note ? <p className="text-sm">Catatan siswa: {s.note}</p> : null}
                      </div>
                      <div className="grid content-start gap-3">
                        <ActionForm toast
                          action={gradeSubmission.bind(null, s.id)}
                          submitLabel={s.graded_at ? "Perbarui nilai" : "Simpan nilai"}
                          submitVariant={s.graded_at ? "kedua" : "utama"}
                          submitSize="sm"
                          className="grid gap-3"
                        >
                          {back}
                          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3">
                            <Field label="Nilai" htmlFor={`score-${s.id}`}>
                              <Input id={`score-${s.id}`} name="score" inputMode="decimal" defaultValue={s.score ?? ""} placeholder="0-100" className="angka" />
                            </Field>
                            <Field label="Komentar" htmlFor={`feedback-${s.id}`}>
                              <Textarea id={`feedback-${s.id}`} name="feedback" rows={2} defaultValue={s.feedback ?? ""} className="min-h-11" />
                            </Field>
                          </div>
                        </ActionForm>
                        {st !== "revisi" ? (
                          <ActionForm toast
                            action={returnSubmission.bind(null, s.id)}
                            submitLabel="Kembalikan untuk revisi"
                            submitVariant="polos"
                            submitSize="sm"
                            className="grid gap-1"
                            confirmTitle={`Kembalikan jawaban ${student.full_name}?`}
                            confirmText="Nilai dikosongkan dan siswa bisa mengirim ulang jawabannya, walau tenggat sudah lewat. Komentar tetap terlihat sebagai petunjuk revisi."
                            confirmLabel="Kembalikan"
                          >
                            {back}
                          </ActionForm>
                        ) : null}
                      </div>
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
