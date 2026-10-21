"use server";

import { redirect } from "next/navigation";
import { logActivity } from "@/lib/data/activity";
import { ALL_SUBMISSION_TYPES, describeTypes, fileKind, type SubmissionType } from "@/lib/submission-types";
import { db, requireRole } from "@/lib/auth/dal";
import { removeFiles } from "@/lib/storage";
import { pgErrorOf } from "@/lib/db/errors";
import { dbError, fail, type ActionState } from "@/lib/action-state";
import { readAttachment, type Attachment } from "@/lib/attachment";

// Kumpulkan atau ganti jawaban tugas (R-02, R-04, R-11, R-13).
// Aturan tenggat & penguncian setelah dinilai dijaga juga oleh trigger database.
export async function submitTask(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireRole("siswa");
  const [[existing], [task]] = await db((tx) =>
    Promise.all([
      tx.submissions.findMany({
        where: { task_id: taskId, student_id: viewer.id },
        select: { id: true, file_path: true, file_name: true, file_size: true, link_url: true, graded_at: true },
      }),
      tx.tasks.findMany({ where: { id: taskId }, select: { submission_types: true } }),
    ]),
  );
  if (existing?.graded_at) return fail("Tugas ini sudah dinilai, jawaban tidak bisa diganti lagi.");

  const attachment = await readAttachment(formData, "tugas", `${taskId}/${viewer.id}`, viewer.id, existing as Attachment | null);
  if ("error" in attachment) return fail(attachment.error);
  if (!attachment.value.file_path && !attachment.value.link_url) {
    return fail("Lampirkan berkas atau kirim tautan terlebih dahulu.");
  }
  // Format yang diterima diatur guru per tugas (database juga memeriksanya)
  const types = (task?.submission_types ?? ALL_SUBMISSION_TYPES) as SubmissionType[];
  const kind = attachment.value.file_path ? fileKind(attachment.value.file_name ?? attachment.value.file_path) : null;
  if (attachment.value.file_path && (!kind || !types.includes(kind))) {
    return fail(`Format berkas ini tidak diterima. Tugas ini menerima ${describeTypes(types)}.`);
  }
  if (attachment.value.link_url && !types.includes("tautan")) {
    return fail(`Tugas ini tidak menerima tautan. Kirim ${describeTypes(types)}.`);
  }
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;

  try {
    await db((tx) =>
      existing
        ? tx.submissions.updateMany({ where: { id: existing.id }, data: { ...attachment.value, note } })
        : tx.submissions.createMany({ data: [{ ...attachment.value, note, task_id: taskId, student_id: viewer.id }] }),
    );
  } catch (error) {
    // Berkas yang terlanjur diunggah dibersihkan agar tidak menumpuk
    if (attachment.value.file_path && attachment.value.file_path !== existing?.file_path) {
      await removeFiles("tugas", [attachment.value.file_path]);
    }
    return dbError(error, "Tugas belum terkirim. Coba lagi.");
  }
  if (attachment.removedPath) await removeFiles("tugas", [attachment.removedPath]);
  await logActivity("kirim_tugas", taskId);
  redirect(`/siswa/tugas/${taskId}?terkirim=1`);
}

// Mulai (atau lanjutkan) kuis (R-05)
export async function startQuiz(quizId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("siswa");
  try {
    await db((tx) => tx.$queryRaw`select public.start_quiz(${quizId}::uuid)`);
  } catch (error) {
    return dbError(error, "Kuis belum bisa dimulai.");
  }
  redirect(`/siswa/kuis/${quizId}/kerjakan`);
}

// Autosave satu jawaban saat siswa memilih/mengetik
export async function saveQuizAnswer(
  attemptId: string,
  questionId: string,
  choice: number | null,
  essay: string | null,
): Promise<{ ok: boolean; error?: string }> {
  await requireRole("siswa");
  try {
    await db((tx) => tx.$executeRaw`select public.save_answer(${attemptId}::uuid, ${questionId}::uuid, ${choice}::int, ${essay})`);
    return { ok: true };
  } catch (e) {
    const error = pgErrorOf(e);
    return { ok: false, error: error?.code === "P0001" ? error.message : "Jawaban belum tersimpan." };
  }
}

export async function submitQuiz(
  quizId: string,
  attemptId: string,
  answers: { question_id: string; choice_index: number | null; essay_text: string | null }[],
): Promise<{ error?: string }> {
  await requireRole("siswa");
  try {
    await db((tx) => tx.$queryRaw`select public.submit_quiz(${attemptId}::uuid, ${JSON.stringify(answers)}::jsonb)`);
  } catch (e) {
    const error = pgErrorOf(e);
    return { error: error?.code === "P0001" ? error.message : "Kuis belum terkirim. Periksa koneksi lalu coba lagi." };
  }
  await logActivity("kerjakan_kuis", quizId);
  redirect(`/siswa/kuis/${quizId}?selesai=1`);
}
