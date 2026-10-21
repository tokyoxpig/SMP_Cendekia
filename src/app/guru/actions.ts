"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbError, fail, ok, type ActionState } from "@/lib/action-state";
import { readAttachment, type Attachment } from "@/lib/attachment";
import { fromWibInputValue } from "@/lib/format";
import { isSubmissionType } from "@/lib/submission-types";
import { JENIS_HAFALAN, PREDIKAT } from "@/lib/tahfiz";
import { PG_MAX_OPTIONS, type AttendanceStatus } from "@/lib/types";

// Aksi guru. RLS memastikan guru hanya bisa mengubah kelas-mapel yang diampunya
// (fungsi teaches()), jadi pemeriksaan di sini fokus pada validasi isian.

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

// Minggu tujuan (kosong = "Umum")
function sectionOf(formData: FormData) {
  return text(formData, "section_id") || null;
}

async function removeFile(bucket: "materi" | "tugas", path: string | null) {
  if (!path) return;
  const supabase = await createClient();
  await supabase.storage.from(bucket).remove([path]);
}

// -------------------------------------------------------------
// Materi (US-4)
// -------------------------------------------------------------
export async function saveMaterial(
  taId: string,
  materialId: string | null,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole("guru");
  const title = text(formData, "title");
  if (!title) return fail("Judul materi wajib diisi.");
  const supabase = await createClient();

  let existing: Attachment | null = null;
  if (materialId) {
    const { data } = await supabase.from("materials").select("file_path, file_name, file_size, link_url").eq("id", materialId).maybeSingle();
    existing = data as Attachment | null;
  }
  const attachment = readAttachment(formData, taId, existing);
  if ("error" in attachment) return fail(attachment.error);

  const values = {
    title,
    body: text(formData, "body") || null,
    is_published: formData.get("is_published") !== "0",
    section_id: sectionOf(formData),
    ...attachment.value,
  };
  const { error } = materialId
    ? await supabase.from("materials").update(values).eq("id", materialId)
    : await supabase.from("materials").insert({ ...values, ta_id: taId });
  if (error) return dbError(error, "Materi belum tersimpan.");
  await removeFile("materi", attachment.removedPath);
  redirect(`/guru/kelas/${taId}/minggu?tersimpan=1`);
}

export async function deleteMaterial(taId: string, materialId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  const { data } = await supabase.from("materials").select("file_path").eq("id", materialId).maybeSingle();
  const { error } = await supabase.from("materials").delete().eq("id", materialId);
  if (error) return dbError(error, "Materi belum bisa dihapus.");
  await removeFile("materi", data?.file_path ?? null);
  redirect(`/guru/kelas/${taId}/minggu`);
}

// -------------------------------------------------------------
// Minggu (outline mapel)
// -------------------------------------------------------------
export async function saveSection(taId: string, sectionId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const title = text(formData, "title");
  if (!title) return fail("Judul minggu wajib diisi.");
  const values = {
    title,
    description: text(formData, "description") || null,
    is_published: formData.get("is_published") !== "0",
  };
  const supabase = await createClient();
  if (sectionId) {
    const { error } = await supabase.from("course_sections").update(values).eq("id", sectionId).eq("ta_id", taId);
    if (error) return dbError(error, "Minggu belum tersimpan.");
    redirect(`/guru/kelas/${taId}/minggu?tersimpan=1#minggu-${sectionId}`);
  }
  const { data: last } = await supabase
    .from("course_sections")
    .select("position")
    .eq("ta_id", taId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("course_sections")
    .insert({ ...values, ta_id: taId, position: (last?.position ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return dbError(error, "Minggu belum bisa dibuat.");
  redirect(`/guru/kelas/${taId}/minggu?tersimpan=1#minggu-${data.id}`);
}

export async function deleteSection(taId: string, sectionId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  // Materi/tugas/kuis di dalamnya tidak ikut terhapus; pindah ke bagian "Umum"
  const { error } = await supabase.from("course_sections").delete().eq("id", sectionId).eq("ta_id", taId);
  if (error) return dbError(error, "Minggu belum bisa dihapus.");
  redirect(`/guru/kelas/${taId}/minggu`);
}

export async function moveSection(taId: string, sectionId: string, direction: "naik" | "turun", _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  const { data } = await supabase.from("course_sections").select("id").eq("ta_id", taId).order("position").order("created_at");
  const ids = (data ?? []).map((s: { id: string }) => s.id);
  const from = ids.indexOf(sectionId);
  const to = direction === "naik" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= ids.length) return ok("");
  [ids[from], ids[to]] = [ids[to], ids[from]];
  // Tulis ulang urutan 1..n agar posisi selalu rapat
  for (const [i, id] of ids.entries()) {
    const { error } = await supabase.from("course_sections").update({ position: i + 1 }).eq("id", id);
    if (error) return dbError(error, "Urutan minggu belum tersimpan.");
  }
  refresh();
  return ok("");
}

// -------------------------------------------------------------
// Beranda kelas (mode ubah): tampilkan/sembunyikan dan pindah minggu
// -------------------------------------------------------------
const ITEM_TABLE ={ materi: "materials", tugas: "tasks", kuis: "quizzes", minggu: "course_sections" } as const;
export type ItemKind = keyof typeof ITEM_TABLE;

export async function setItemPublished(taId: string, kind: ItemKind, id: string, published: boolean, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  if (kind === "kuis" && published) {
    const { count } = await supabase.from("quiz_questions").select("id", { count: "exact", head: true }).eq("quiz_id", id);
    if (!count) return fail("Tambahkan minimal satu soal sebelum kuis diterbitkan.");
  }
  const { error } = await supabase.from(ITEM_TABLE[kind]).update({ is_published: published }).eq("id", id).eq("ta_id", taId);
  if (error) return dbError(error, "Status belum bisa diubah.");
  refresh();
  return ok(published ? "Ditampilkan ke siswa." : "Disembunyikan dari siswa.");
}

export async function moveItemToSection(taId: string, kind: Exclude<ItemKind, "minggu">, id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  const { error } = await supabase.from(ITEM_TABLE[kind]).update({ section_id: sectionOf(formData) }).eq("id", id).eq("ta_id", taId);
  if (error) return dbError(error, "Belum bisa dipindahkan.");
  refresh();
  return ok("Dipindahkan.");
}

// -------------------------------------------------------------
// Salin konten dari kelas lain (seperti Import di EMAS)
// -------------------------------------------------------------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pickedIds = (formData: FormData, key: string) => formData.getAll(key).filter((v): v is string => typeof v === "string" && UUID.test(v));

export async function copyCourseContent(toTa: string, fromTa: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const picked = { s: pickedIds(formData, "s"), m: pickedIds(formData, "m"), t: pickedIds(formData, "t"), k: pickedIds(formData, "k") };
  if (!picked.s.length && !picked.m.length && !picked.t.length && !picked.k.length) return fail("Pilih minimal satu isi untuk disalin.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_course_content", {
    p_from: fromTa,
    p_to: toTa,
    p_sections: picked.s,
    p_materials: picked.m,
    p_tasks: picked.t,
    p_quizzes: picked.k,
  });
  if (error) return dbError(error, "Konten belum bisa disalin.");
  const result = data as { count: number; files: { from: string; to: string }[] };

  // Berkas disalin, bukan dipakai bersama, agar menghapus materi di satu kelas
  // tidak menghapus berkas di kelas lain. Kelas sumber bisa dari semester lama
  // yang tidak lagi terbaca lewat RLS, jadi penyalinan memakai kunci server.
  if (result.files.length) {
    const failed: string[] = [];
    try {
      const storage = createAdminClient().storage.from("materi");
      for (const f of result.files) {
        const { error: copyError } = await storage.copy(f.from, f.to);
        if (copyError) failed.push(f.to);
      }
    } catch {
      failed.push(...result.files.map((f) => f.to));
    }
    // Lampiran yang gagal disalin dilepas agar tidak menjadi tautan rusak
    if (failed.length) {
      await Promise.all([
        supabase.from("materials").update({ file_path: null, file_name: null, file_size: null }).eq("ta_id", toTa).in("file_path", failed),
        supabase.from("tasks").update({ file_path: null, file_name: null }).eq("ta_id", toTa).in("file_path", failed),
      ]);
    }
  }

  redirect(`/guru/kelas/${toTa}/minggu?tersalin=${result.count}`);
}

// -------------------------------------------------------------
// Tugas (US-5)
// -------------------------------------------------------------
export async function saveTask(taId: string, taskId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const title = text(formData, "title");
  const dueAt = fromWibInputValue(text(formData, "due_at"));
  if (!title) return fail("Judul tugas wajib diisi.");
  if (!dueAt) return fail("Tentukan batas waktu pengumpulan.");
  const supabase = await createClient();

  let existing: Attachment | null = null;
  if (taskId) {
    const { data } = await supabase.from("tasks").select("file_path, file_name, link_url").eq("id", taskId).maybeSingle();
    existing = data ? { ...(data as Omit<Attachment, "file_size">), file_size: null } : null;
  }
  const attachment = readAttachment(formData, taId, existing);
  if ("error" in attachment) return fail(attachment.error);
  const { file_path, file_name, link_url } = attachment.value;

  const submissionTypes = formData.getAll("submission_types").filter(isSubmissionType);
  if (submissionTypes.length === 0) return fail("Pilih minimal satu format pengumpulan.");

  const values = {
    title,
    instructions: text(formData, "instructions") || null,
    due_at: dueAt,
    allow_late: formData.get("allow_late") === "1",
    submission_types: [...new Set(submissionTypes)],
    is_published: formData.get("is_published") !== "0",
    section_id: sectionOf(formData),
    file_path,
    file_name,
    link_url,
  };
  if (taskId) {
    const { error } = await supabase.from("tasks").update(values).eq("id", taskId);
    if (error) return dbError(error, "Tugas belum tersimpan.");
    await removeFile("materi", attachment.removedPath);
    redirect(`/guru/kelas/${taId}/tugas/${taskId}`);
  }
  const { data, error } = await supabase.from("tasks").insert({ ...values, ta_id: taId }).select("id").single();
  if (error) return dbError(error, "Tugas belum bisa dibuat.");
  redirect(`/guru/kelas/${taId}/tugas/${data.id}?baru=1`);
}

export async function deleteTask(taId: string, taskId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  const { count } = await supabase.from("submissions").select("id", { count: "exact", head: true }).eq("task_id", taskId);
  if (count) return fail("Tugas yang sudah dikumpulkan siswa tidak bisa dihapus. Sembunyikan saja dari siswa.");
  const { data } = await supabase.from("tasks").select("file_path").eq("id", taskId).maybeSingle();
  const { error } = await supabase.from("tasks").delete().eq("id", taskId);
  if (error) return dbError(error, "Tugas belum bisa dihapus.");
  await removeFile("materi", data?.file_path ?? null);
  redirect(`/guru/kelas/${taId}/minggu`);
}

export async function gradeSubmission(submissionId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const raw = text(formData, "score").replace(",", ".");
  const score = raw === "" ? null : Number(raw);
  if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) return fail("Nilai harus 0 sampai 100.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("submissions")
    .update({ score, feedback: text(formData, "feedback") || null })
    .eq("id", submissionId);
  if (error) return dbError(error, "Nilai belum tersimpan.");
  refresh();
  return ok(score === null ? "Nilai dikosongkan." : "Nilai tersimpan. Jawaban siswa kini terkunci.");
}

// -------------------------------------------------------------
// Kuis (US-6, R-05, R-06)
// -------------------------------------------------------------
export async function saveQuiz(taId: string, quizId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const title = text(formData, "title");
  const duration = Number(text(formData, "duration_minutes"));
  const opensAt = fromWibInputValue(text(formData, "opens_at"));
  const closesAt = fromWibInputValue(text(formData, "closes_at"));
  if (!title) return fail("Judul kuis wajib diisi.");
  if (!Number.isInteger(duration) || duration < 1 || duration > 240) return fail("Durasi 1 sampai 240 menit.");
  if (opensAt && closesAt && closesAt <= opensAt) return fail("Waktu tutup harus setelah waktu buka.");

  const values = {
    title,
    description: text(formData, "description") || null,
    duration_minutes: duration,
    opens_at: opensAt,
    closes_at: closesAt,
    section_id: sectionOf(formData),
    shuffle_questions: formData.get("shuffle_questions") === "1",
    shuffle_options: formData.get("shuffle_options") === "1",
  };
  const supabase = await createClient();
  if (quizId) {
    const { error } = await supabase.from("quizzes").update(values).eq("id", quizId);
    if (error) return dbError(error, "Pengaturan kuis belum tersimpan.");
    refresh();
    return ok("Pengaturan kuis tersimpan.");
  }
  const { data, error } = await supabase.from("quizzes").insert({ ...values, ta_id: taId }).select("id").single();
  if (error) return dbError(error, "Kuis belum bisa dibuat.");
  redirect(`/guru/kelas/${taId}/kuis/${data.id}`);
}

async function quizHasAttempts(quizId: string) {
  const supabase = await createClient();
  const { count } = await supabase.from("quiz_attempts").select("id", { count: "exact", head: true }).eq("quiz_id", quizId);
  return Boolean(count);
}

export async function addQuestion(quizId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  if (await quizHasAttempts(quizId)) return fail("Soal tidak bisa diubah karena sudah ada siswa yang mengerjakan.");

  const type = text(formData, "type") === "esai" ? "esai" : "pg";
  const prompt = text(formData, "prompt");
  const points = Number(text(formData, "points").replace(",", ".") || 1);
  if (!prompt) return fail("Tulis pertanyaannya terlebih dahulu.");
  if (!Number.isFinite(points) || points <= 0 || points > 100) return fail("Poin soal 0,5 sampai 100.");

  let options: string[] | null = null;
  let correct: number | null = null;
  if (type === "pg") {
    // R-20: 2 sampai 5 pilihan
    if (text(formData, `option_${PG_MAX_OPTIONS}`)) return fail("Soal pilihan ganda paling banyak 5 pilihan jawaban.");
    const raw = Array.from({ length: PG_MAX_OPTIONS }, (_, i) => ({ i, value: text(formData, `option_${i}`) }));
    const filled = raw.filter((o) => o.value);
    if (filled.length < 2) return fail("Soal pilihan ganda butuh minimal 2 pilihan jawaban.");
    const correctRaw = text(formData, "correct");
    // US-6: soal PG tanpa kunci jawaban ditolak
    if (correctRaw === "") return fail("Pilih kunci jawaban untuk soal pilihan ganda.");
    const picked = raw[Number(correctRaw)];
    if (!picked?.value) return fail("Kunci jawaban harus pada pilihan yang terisi.");
    options = filled.map((o) => o.value);
    correct = filled.findIndex((o) => o.i === picked.i);
  }

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("quiz_questions")
    .select("position")
    .eq("quiz_id", quizId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("quiz_questions").insert({
    quiz_id: quizId,
    type,
    prompt,
    options,
    correct_index: correct,
    points,
    position: (last?.position ?? 0) + 1,
  });
  if (error) return dbError(error, "Soal belum tersimpan.");
  refresh();
  return ok("Soal ditambahkan.");
}

export async function deleteQuestion(quizId: string, questionId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  if (await quizHasAttempts(quizId)) return fail("Soal tidak bisa dihapus karena sudah ada siswa yang mengerjakan.");
  const supabase = await createClient();
  const { error } = await supabase.from("quiz_questions").delete().eq("id", questionId).eq("quiz_id", quizId);
  if (error) return dbError(error, "Soal belum bisa dihapus.");
  refresh();
  return ok("Soal dihapus.");
}

export async function setQuizPublished(quizId: string, published: boolean, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  if (published) {
    const { count } = await supabase.from("quiz_questions").select("id", { count: "exact", head: true }).eq("quiz_id", quizId);
    if (!count) return fail("Tambahkan minimal satu soal sebelum kuis diterbitkan.");
  }
  const { error } = await supabase.from("quizzes").update({ is_published: published }).eq("id", quizId);
  if (error) return dbError(error, "Status kuis belum bisa diubah.");
  refresh();
  return ok(published ? "Kuis diterbitkan. Siswa sudah bisa melihatnya." : "Kuis disembunyikan dari siswa.");
}

export async function deleteQuiz(taId: string, quizId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  if (await quizHasAttempts(quizId)) return fail("Kuis yang sudah dikerjakan siswa tidak bisa dihapus. Sembunyikan saja.");
  const supabase = await createClient();
  const { error } = await supabase.from("quizzes").delete().eq("id", quizId);
  if (error) return dbError(error, "Kuis belum bisa dihapus.");
  redirect(`/guru/kelas/${taId}/minggu`);
}

export async function gradeEssay(attemptId: string, questionId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const score = Number(text(formData, "score").replace(",", "."));
  if (!Number.isFinite(score)) return fail("Isi nilai berupa angka.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("grade_essay", { p_attempt: attemptId, p_question: questionId, p_score: score });
  if (error) return dbError(error, "Nilai esai belum tersimpan.");
  refresh();
  return ok("Nilai esai tersimpan.");
}

// -------------------------------------------------------------
// Presensi (US-8, R-07)
// -------------------------------------------------------------
export async function createMeeting(taId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const date = text(formData, "meeting_date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Pilih tanggal pertemuan.");
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("meetings")
    .select("number")
    .eq("ta_id", taId)
    .order("number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("meetings")
    .insert({ ta_id: taId, number: (last?.number ?? 0) + 1, meeting_date: date, topic: text(formData, "topic") || null })
    .select("id")
    .single();
  if (error) return dbError(error, "Pertemuan belum bisa dibuat.");
  redirect(`/guru/kelas/${taId}/presensi/${data.id}`);
}

const STATUSES: AttendanceStatus[] = ["hadir", "sakit", "izin", "alpa"];

export async function saveAttendance(meetingId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const rows: { meeting_id: string; student_id: string; status: AttendanceStatus; note: string | null }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("status_") || typeof value !== "string") continue;
    if (!STATUSES.includes(value as AttendanceStatus)) continue;
    const studentId = key.slice("status_".length);
    rows.push({ meeting_id: meetingId, student_id: studentId, status: value as AttendanceStatus, note: text(formData, `note_${studentId}`) || null });
  }
  if (rows.length === 0) return fail("Belum ada status yang dipilih.");
  const supabase = await createClient();
  const topic = formData.get("topic");
  if (typeof topic === "string") {
    await supabase.from("meetings").update({ topic: topic.trim() || null }).eq("id", meetingId);
  }
  const { error } = await supabase.from("attendance").upsert(rows, { onConflict: "meeting_id,student_id" });
  if (error) return dbError(error, "Presensi belum tersimpan.");
  refresh();
  return ok(`Presensi ${rows.length} siswa tersimpan.`);
}

export async function deleteMeeting(taId: string, meetingId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  const { error } = await supabase.from("meetings").delete().eq("id", meetingId);
  if (error) return dbError(error, "Pertemuan belum bisa dihapus.");
  redirect(`/guru/kelas/${taId}/presensi`);
}

// -------------------------------------------------------------
// Catatan wali kelas untuk ringkasan laporan (US-23, R-25).
// RLS: hanya wali kelas itu, dan hanya untuk siswa di kelasnya.
// -------------------------------------------------------------
export async function saveWaliNotes(classId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const notes: { student_id: string; catatan: string }[] = [];
  const cleared: string[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("catatan_") || typeof value !== "string") continue;
    const studentId = key.slice("catatan_".length);
    const catatan = value.trim().slice(0, 2000);
    if (catatan) notes.push({ student_id: studentId, catatan });
    else cleared.push(studentId);
  }
  const supabase = await createClient();
  if (notes.length) {
    const { error } = await supabase
      .from("catatan_wali")
      .upsert(notes.map((n) => ({ ...n, class_id: classId })), { onConflict: "class_id,student_id" });
    if (error) return dbError(error, "Catatan belum tersimpan.");
  }
  if (cleared.length) {
    const { error } = await supabase.from("catatan_wali").delete().eq("class_id", classId).in("student_id", cleared);
    if (error) return dbError(error, "Catatan belum tersimpan.");
  }
  refresh();
  return ok("Catatan wali kelas tersimpan.");
}

// -------------------------------------------------------------
// Hafalan tahfiz (US-22, R-27). Aturan ayat, tanggal, dan kepemilikan
// entri dijaga trigger dan RLS di database.
// -------------------------------------------------------------
export async function saveHafalan(classId: string, entryId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const studentId = text(formData, "student_id");
  const tanggal = text(formData, "tanggal");
  const jenis = text(formData, "jenis");
  const surah = Number(text(formData, "surah"));
  const ayatMulai = Number(text(formData, "ayat_mulai"));
  const ayatSelesai = Number(text(formData, "ayat_selesai") || text(formData, "ayat_mulai"));
  const predikat = text(formData, "predikat");
  if (!entryId && !studentId) return fail("Pilih siswa.", { student_id: "Pilih siswa." });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return fail("Isi tanggal setoran.", { tanggal: "Isi tanggal setoran." });
  if (!(jenis in JENIS_HAFALAN)) return fail("Pilih jenis: setoran baru atau murajaah.");
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return fail("Pilih surah.", { surah: "Pilih surah." });
  if (!Number.isInteger(ayatMulai) || ayatMulai < 1) return fail("Ayat awal minimal 1.", { ayat_mulai: "Minimal 1." });
  if (!Number.isInteger(ayatSelesai) || ayatSelesai < ayatMulai) return fail("Ayat akhir tidak boleh lebih kecil dari ayat awal.", { ayat_selesai: "Tidak boleh lebih kecil dari ayat awal." });
  if (!(PREDIKAT as readonly string[]).includes(predikat)) return fail("Pilih predikat.", { predikat: "Pilih predikat." });

  const values = {
    tanggal,
    jenis,
    surah,
    ayat_mulai: ayatMulai,
    ayat_selesai: ayatSelesai,
    predikat,
    catatan: text(formData, "catatan").slice(0, 500) || null,
  };
  const supabase = await createClient();
  if (entryId) {
    const { data, error } = await supabase.from("hafalan").update(values).eq("id", entryId).eq("class_id", classId).select("id");
    if (error) return dbError(error, "Catatan hafalan belum tersimpan.");
    if (!data?.length) return fail("Hanya ustadz yang mencatat yang bisa mengubah entri ini.");
    redirect(`/guru/tahfiz/${classId}?tersimpan=1`);
  }
  const { error } = await supabase.from("hafalan").insert({ ...values, class_id: classId, student_id: studentId });
  if (error) return dbError(error, "Catatan hafalan belum tersimpan.");
  refresh();
  return ok("Setoran tercatat.");
}

export async function deleteHafalan(classId: string, entryId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const supabase = await createClient();
  const { data, error } = await supabase.from("hafalan").delete().eq("id", entryId).eq("class_id", classId).select("id");
  if (error) return dbError(error, "Catatan belum bisa dihapus.");
  if (!data?.length) return fail("Hanya ustadz yang mencatat yang bisa menghapus entri ini.");
  refresh();
  return ok("Catatan dihapus.");
}
