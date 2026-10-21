"use server";

import { redirect } from "next/navigation";
import { logActivity } from "@/lib/data/activity";
import { db, requireRole } from "@/lib/auth/dal";
import { removeFiles } from "@/lib/storage";
import { pgErrorOf } from "@/lib/db/errors";
import { dbError, fail, type ActionState } from "@/lib/action-state";
import { verifyUpload } from "@/lib/storage/token";
import { isHttpUrl } from "@/lib/files";
import type { SubmissionFile } from "@/lib/types";

// Kumpulkan atau ganti jawaban tugas (US-07, R-14 sampai R-16).
// Semua aturan (tanggal buka, tenggat, batas berkas, jenis jawaban, terkunci
// setelah dinilai, dibebaskan) diperiksa submit_task() di database.
export async function submitTask(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireRole("siswa");
  const prefix = `${taskId}/${viewer.id}/`;

  // Berkas baru: hanya token dari /api/unggah untuk tugas dan siswa ini
  const uploaded: SubmissionFile[] = [];
  for (const token of formData.getAll("berkas_token")) {
    const upload = typeof token === "string" ? await verifyUpload(token) : null;
    if (!upload || upload.userId !== viewer.id || upload.bucket !== "tugas" || !upload.key.startsWith(prefix)) {
      return fail("Berkas tidak valid. Unggah ulang berkasnya.");
    }
    uploaded.push({ path: upload.key, name: upload.name, size: upload.size });
  }
  // Berkas lama yang dipertahankan diambil dari kiriman sebelumnya, bukan dari browser
  const keep = new Set(formData.getAll("keep").map(String));
  const [previous] = await db((tx) => tx.$queryRaw<{ files: SubmissionFile[] }[]>`select files from public.v_pengumpulan_siswa where task_id = ${taskId}::uuid`);
  const files = [...(previous?.files ?? []).filter((f) => keep.has(f.path)), ...uploaded];

  const link = String(formData.get("link_url") ?? "").trim() || null;
  if (link && !isHttpUrl(link)) return fail("Tautan harus diawali https://");
  const textAnswer = String(formData.get("text_answer") ?? "").trim().slice(0, 20000) || null;
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;

  let removed: string[] = [];
  try {
    const [row] = await db((tx) =>
      tx.$queryRaw<{ r: { removed: string[] } }[]>`select public.submit_task(${taskId}::uuid, ${JSON.stringify(files)}::jsonb, ${link}, ${textAnswer}, ${note}) as r`,
    );
    removed = row.r.removed;
  } catch (error) {
    // Berkas yang terlanjur diunggah dibersihkan agar tidak menumpuk
    if (uploaded.length) await removeFiles("tugas", uploaded.map((f) => f.path));
    return dbError(error, "Tugas belum terkirim. Coba lagi.");
  }
  if (removed.length) await removeFiles("tugas", removed);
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
