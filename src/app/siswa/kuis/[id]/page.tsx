import type { Metadata } from "next";
import { logActivity } from "@/lib/data/activity";
import { Exam } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { notFound } from "next/navigation";
import { Timer } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getStudentQuizzes, quizReviewState } from "@/lib/data/student";
import { Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { startQuiz } from "@/app/siswa/actions";
import { formatDateTime, formatScore } from "@/lib/format";

export const metadata: Metadata = { title: "Kuis" };

export default async function StudentQuizPage({ params, searchParams }: PageProps<"/siswa/kuis/[id]">) {
  const viewer = await requireRole("siswa");
  const { id } = await params;
  await logActivity("buka_kuis", id);
  const sp = await searchParams;
  const quiz = (await getStudentQuizzes(viewer.id)).find((q) => q.id === id);
  if (!quiz) notFound();
  const review = quizReviewState(quiz);

  return (
    <div className="grid gap-6">
      {sp.selesai ? <FormMessage state={{ success: "Jawabanmu sudah terkirim. Jazakallahu khairan." }} /> : null}

      <PageTitle
        icon={<Exam aria-hidden weight="fill" />}
        title={quiz.title}
        crumbs={[{ href: "/siswa/mapel", label: "Mata pelajaran" }, { href: `/siswa/mapel/${quiz.ta_id}`, label: quiz.course.subject.nama }, { label: "Kuis" }]}
      />

      {quiz.description ? <p className="whitespace-pre-line leading-relaxed">{quiz.description}</p> : null}

      <Sheet className="grid gap-3 p-5">
        <dl className="grid gap-2 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-tinta-2">Waktu mengerjakan</dt>
            <dd className="angka flex items-center gap-1.5 font-medium">
              <Timer aria-hidden className="size-4" /> {quiz.duration_minutes} menit
            </dd>
          </div>
          {quiz.opens_at ? (
            <div>
              <dt className="text-sm text-tinta-2">Dibuka</dt>
              <dd className="angka font-medium">{formatDateTime(quiz.opens_at)}</dd>
            </div>
          ) : null}
          {quiz.closes_at ? (
            <div>
              <dt className="text-sm text-tinta-2">Ditutup</dt>
              <dd className="angka font-medium">{formatDateTime(quiz.closes_at)}</dd>
            </div>
          ) : null}
        </dl>

        {quiz.status === "tersedia" ? (
          <div className="grid gap-3 border-t border-garis pt-4">
            <ul className="grid list-disc gap-1 pl-5 text-sm text-tinta-2">
              <li>Kuis hanya bisa dikerjakan satu kali.</li>
              <li>Waktu mulai berjalan saat kamu menekan tombol di bawah, dan tidak berhenti walau halaman ditutup.</li>
              <li>Jawaban tersimpan otomatis. Saat waktu habis, jawaban terkirim sendiri.</li>
            </ul>
            <ActionForm
              action={startQuiz.bind(null, quiz.id)}
              submitLabel="Mulai kerjakan"
              pendingLabel="Menyiapkan soal..."
              confirmTitle="Mulai kuis sekarang?"
              confirmText={`Waktumu ${quiz.duration_minutes} menit dan langsung berjalan begitu kuis dimulai. Kuis hanya bisa dikerjakan satu kali.`}
              confirmLabel="Mulai"
            />
          </div>
        ) : null}

        {quiz.status === "berlangsung" ? (
          <div className="border-t border-garis pt-4">
            <ButtonLink href={`/siswa/kuis/${quiz.id}/kerjakan`}>Lanjutkan mengerjakan</ButtonLink>
          </div>
        ) : null}

        {quiz.status === "dijadwalkan" ? (
          <p className="border-t border-garis pt-4 text-tinta-2">Kuis belum dibuka. Kembali lagi pada {formatDateTime(quiz.opens_at!)}.</p>
        ) : null}

        {quiz.status === "selesai" ? (
          <div className="flex items-baseline justify-between gap-3 border-t border-garis pt-4">
            <span className="text-tinta-2">Nilaimu</span>
            <span className="angka font-display text-3xl font-extrabold">{formatScore(quiz.score)}</span>
          </div>
        ) : null}

        {quiz.status === "menunggu-nilai" ? (
          <p className="border-t border-garis pt-4 text-tinta-2">
            Sudah dikerjakan. Nilai akhir muncul setelah guru menilai jawaban esai.
          </p>
        ) : null}

        {(quiz.status === "selesai" || quiz.status === "menunggu-nilai") && review === "terbuka" ? (
          <div className="border-t border-garis pt-4">
            <ButtonLink href={`/siswa/kuis/${quiz.id}/pembahasan`} variant="kedua">
              Lihat pembahasan
            </ButtonLink>
          </div>
        ) : null}

        {(quiz.status === "selesai" || quiz.status === "menunggu-nilai") && review === "nanti" ? (
          <p className="border-t border-garis pt-4 text-sm text-tinta-2">
            Pembahasan bisa dilihat setelah kuis ditutup, {formatDateTime(quiz.closes_at!)}.
          </p>
        ) : null}

        {quiz.status === "ditutup" ? (
          <p className="border-t border-garis pt-4 text-merah">Kuis sudah ditutup dan kamu belum mengerjakannya.</p>
        ) : null}
      </Sheet>
    </div>
  );
}
