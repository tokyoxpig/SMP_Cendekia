"use server";

import { redirect } from "next/navigation";
import { logActivity } from "@/lib/data/activity";
import { ALL_SUBMISSION_TYPES, describeTypes, fileKind, type SubmissionType } from "@/lib/submission-types";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionState } from "@/lib/action-state";
import { readAttachment, type Attachment } from "@/lib/attachment";

// Kumpulkan atau ganti jawaban tugas (R-02, R-04, R-11, R-13).
// Aturan tenggat & penguncian setelah dinilai dijaga juga oleh trigger database.
export async function submitTask(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireRole("siswa");
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("submissions")
    .select("id, file_path, file_name, file_size, link_url, graded_at")
    .eq("task_id", taskId)
    .eq("student_id", viewer.id)
    .maybeSingle();
  if (existing?.graded_at) return fail("Tugas ini sudah dinilai, jawaban tidak bisa diganti lagi.");

  const attachment = readAttachment(formData, `${taskId}/${viewer.id}`, existing as Attachment | null);
  if ("error" in attachment) return fail(attachment.error);
  if (!attachment.value.file_path && !attachment.value.link_url) {
    return fail("Lampirkan berkas atau kirim tautan terlebih dahulu.");
  }
  // Format yang diterima diatur guru per tugas (database juga memeriksanya)
  const { data: task } = await supabase.from("tasks").select("submission_types").eq("id", taskId).maybeSingle();
  const types = (task?.submission_types ?? ALL_SUBMISSION_TYPES) as SubmissionType[];
  const kind = attachment.value.file_path ? fileKind(attachment.value.file_name ?? attachment.value.file_path) : null;
  if (attachment.value.file_path && (!kind || !types.includes(kind))) {
    return fail(`Format berkas ini tidak diterima. Tugas ini menerima ${describeTypes(types)}.`);
  }
  if (attachment.value.link_url && !types.includes("tautan")) {
    return fail(`Tugas ini tidak menerima tautan. Kirim ${describeTypes(types)}.`);
  }
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;

  const { error } = existing
    ? await supabase.from("submissions").update({ ...attachment.value, note }).eq("id", existing.id)
    : await supabase.from("submissions").insert({ ...attachment.value, note, task_id: taskId, student_id: viewer.id });
  if (error) {
    // Berkas yang terlanjur diunggah dibersihkan agar tidak menumpuk
    if (attachment.value.file_path && attachment.value.file_path !== existing?.file_path) {
      await supabase.storage.from("tugas").remove([attachment.value.file_path]);
    }
    return dbError(error, "Tugas belum terkirim. Coba lagi.");
  }
  if (attachment.removedPath) await supabase.storage.from("tugas").remove([attachment.removedPath]);
  await logActivity("kirim_tugas", taskId);
  redirect(`/siswa/tugas/${taskId}?terkirim=1`);
}

// Mulai (atau lanjutkan) kuis (R-05)
export async function startQuiz(quizId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("siswa");
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_quiz", { p_quiz: quizId });
  if (error) return dbError(error, "Kuis belum bisa dimulai.");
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
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_answer", {
    p_attempt: attemptId,
    p_question: questionId,
    p_choice: choice,
    p_text: essay,
  });
  return error ? { ok: false, error: error.code === "P0001" ? error.message : "Jawaban belum tersimpan." } : { ok: true };
}

export async function submitQuiz(
  quizId: string,
  attemptId: string,
  answers: { question_id: string; choice_index: number | null; essay_text: string | null }[],
): Promise<{ error?: string }> {
  await requireRole("siswa");
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_quiz", { p_attempt: attemptId, p_answers: answers });
  if (error) return { error: error.code === "P0001" ? error.message : "Kuis belum terkirim. Periksa koneksi lalu coba lagi." };
  await logActivity("kerjakan_kuis", quizId);
  redirect(`/siswa/kuis/${quizId}?selesai=1`);
}
