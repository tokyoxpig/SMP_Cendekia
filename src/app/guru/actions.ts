"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, requireRole } from "@/lib/auth/dal";
import { Prisma, type Tx } from "@/lib/db";
import { toDbDate } from "@/lib/db/serialize";
import { copyFile, removeFiles } from "@/lib/storage";
import { dbError, fail, ok, type ActionState } from "@/lib/action-state";
import { readAttachment, type Attachment } from "@/lib/attachment";
import { fromWibInputValue, todayWib } from "@/lib/format";
import { isSubmissionType } from "@/lib/submission-types";
import { JENIS_HAFALAN, PREDIKAT } from "@/lib/tahfiz";
import { PG_MAX_OPTIONS, type AttendanceStatus } from "@/lib/types";
import { IMPORT_MAX_CHARS, IMPORT_MAX_QUESTIONS, parseQuizText } from "@/lib/quiz-import";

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

async function removeFile(bucket: "materi" | "tugas", path: string | null | undefined) {
  await removeFiles(bucket, [path]);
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
  const viewer = await requireRole("guru");
  const title = text(formData, "title");
  if (!title) return fail("Judul materi wajib diisi.");

  let existing: Attachment | null = null;
  if (materialId) {
    const [data] = await db((tx) =>
      tx.materials.findMany({ where: { id: materialId }, select: { file_path: true, file_name: true, file_size: true, link_url: true } }),
    );
    existing = data ?? null;
  }
  const attachment = await readAttachment(formData, "materi", taId, viewer.id, existing);
  if ("error" in attachment) return fail(attachment.error);

  const values = {
    title,
    body: text(formData, "body") || null,
    is_published: formData.get("is_published") !== "0",
    section_id: sectionOf(formData),
    ...attachment.value,
  };
  try {
    await db((tx) =>
      materialId
        ? tx.materials.updateMany({ where: { id: materialId }, data: values })
        : tx.materials.createMany({ data: [{ ...values, ta_id: taId }] }),
    );
  } catch (error) {
    return dbError(error, "Materi belum tersimpan.");
  }
  await removeFile("materi", attachment.removedPath);
  redirect(`/guru/kelas/${taId}/minggu?tersimpan=1`);
}

export async function deleteMaterial(taId: string, materialId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  let path: string | null = null;
  try {
    path = await db(async (tx) => {
      const [data] = await tx.materials.findMany({ where: { id: materialId }, select: { file_path: true } });
      await tx.materials.deleteMany({ where: { id: materialId } });
      return data?.file_path ?? null;
    });
  } catch (error) {
    return dbError(error, "Materi belum bisa dihapus.");
  }
  await removeFile("materi", path);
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
  if (sectionId) {
    try {
      await db((tx) => tx.course_sections.updateMany({ where: { id: sectionId, ta_id: taId }, data: values }));
    } catch (error) {
      return dbError(error, "Minggu belum tersimpan.");
    }
    redirect(`/guru/kelas/${taId}/minggu?tersimpan=1#minggu-${sectionId}`);
  }
  let newId: string;
  try {
    newId = await db(async (tx) => {
      const [last] = await tx.course_sections.findMany({ where: { ta_id: taId }, select: { position: true }, orderBy: { position: "desc" }, take: 1 });
      const row = await tx.course_sections.create({ data: { ...values, ta_id: taId, position: (last?.position ?? 0) + 1 }, select: { id: true } });
      return row.id;
    });
  } catch (error) {
    return dbError(error, "Minggu belum bisa dibuat.");
  }
  redirect(`/guru/kelas/${taId}/minggu?tersimpan=1#minggu-${newId}`);
}

export async function deleteSection(taId: string, sectionId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  // Materi/tugas/kuis di dalamnya tidak ikut terhapus; pindah ke bagian "Umum"
  try {
    await db((tx) => tx.course_sections.deleteMany({ where: { id: sectionId, ta_id: taId } }));
  } catch (error) {
    return dbError(error, "Minggu belum bisa dihapus.");
  }
  redirect(`/guru/kelas/${taId}/minggu`);
}

export async function moveSection(taId: string, sectionId: string, direction: "naik" | "turun", _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  try {
    await db(async (tx) => {
      const data = await tx.course_sections.findMany({ where: { ta_id: taId }, select: { id: true }, orderBy: [{ position: "asc" }, { created_at: "asc" }] });
      const ids = data.map((s) => s.id);
      const from = ids.indexOf(sectionId);
      const to = direction === "naik" ? from - 1 : from + 1;
      if (from < 0 || to < 0 || to >= ids.length) return;
      [ids[from], ids[to]] = [ids[to], ids[from]];
      // Tulis ulang urutan 1..n agar posisi selalu rapat
      for (const [i, id] of ids.entries()) {
        await tx.course_sections.updateMany({ where: { id }, data: { position: i + 1 } });
      }
    });
  } catch (error) {
    return dbError(error, "Urutan minggu belum tersimpan.");
  }
  refresh();
  return ok("");
}

// -------------------------------------------------------------
// Beranda kelas (mode ubah): tampilkan/sembunyikan dan pindah minggu
// -------------------------------------------------------------
export type ItemKind = "materi" | "tugas" | "kuis" | "minggu";

// Ubah satu kolom item di ruang mapel ini, apa pun jenisnya
function updateItem(tx: Tx, kind: ItemKind, id: string, taId: string, data: { is_published?: boolean; section_id?: string | null }) {
  const where = { id, ta_id: taId };
  switch (kind) {
    case "materi":
      return tx.materials.updateMany({ where, data });
    case "tugas":
      return tx.tasks.updateMany({ where, data });
    case "kuis":
      return tx.quizzes.updateMany({ where, data });
    case "minggu":
      return tx.course_sections.updateMany({ where, data: { is_published: data.is_published } });
  }
}

export async function setItemPublished(taId: string, kind: ItemKind, id: string, published: boolean, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  if (kind === "kuis" && published) {
    const count = await db((tx) => tx.quiz_questions.count({ where: { quiz_id: id } }));
    if (!count) return fail("Tambahkan minimal satu soal sebelum kuis diterbitkan.");
  }
  try {
    await db((tx) => updateItem(tx, kind, id, taId, { is_published: published }));
  } catch (error) {
    return dbError(error, "Status belum bisa diubah.");
  }
  refresh();
  return ok(published ? "Ditampilkan ke siswa." : "Disembunyikan dari siswa.");
}

export async function moveItemToSection(taId: string, kind: Exclude<ItemKind, "minggu">, id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  try {
    await db((tx) => updateItem(tx, kind, id, taId, { section_id: sectionOf(formData) }));
  } catch (error) {
    return dbError(error, "Belum bisa dipindahkan.");
  }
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

  type CopyResult = { count: number; files: { from: string; to: string }[] };
  let result: CopyResult;
  try {
    const [row] = await db((tx) =>
      tx.$queryRaw<{ r: CopyResult }[]>`select public.copy_course_content(${fromTa}::uuid, ${toTa}::uuid, ${picked.s}::uuid[], ${picked.m}::uuid[], ${picked.t}::uuid[], ${picked.k}::uuid[]) as r`,
    );
    result = row.r;
  } catch (error) {
    return dbError(error, "Konten belum bisa disalin.");
  }

  // Berkas disalin, bukan dipakai bersama, agar menghapus materi di satu kelas
  // tidak menghapus berkas di kelas lain. Kelas sumber bisa dari semester lama
  // yang tidak lagi terbaca lewat RLS; RPC di atas sudah memeriksa haknya.
  if (result.files.length) {
    const failed: string[] = [];
    for (const f of result.files) {
      try {
        await copyFile("materi", f.from, f.to);
      } catch {
        failed.push(f.to);
      }
    }
    // Lampiran yang gagal disalin dilepas agar tidak menjadi tautan rusak
    if (failed.length) {
      await db((tx) =>
        Promise.all([
          tx.materials.updateMany({ where: { ta_id: toTa, file_path: { in: failed } }, data: { file_path: null, file_name: null, file_size: null } }),
          tx.tasks.updateMany({ where: { ta_id: toTa, file_path: { in: failed } }, data: { file_path: null, file_name: null } }),
        ]),
      );
    }
  }

  redirect(`/guru/kelas/${toTa}/minggu?tersalin=${result.count}`);
}

// -------------------------------------------------------------
// Tugas (US-5)
// -------------------------------------------------------------
export async function saveTask(taId: string, taskId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireRole("guru");
  const title = text(formData, "title");
  const opensAt = fromWibInputValue(text(formData, "opens_at"));
  const dueAt = fromWibInputValue(text(formData, "due_at"));
  if (!title) return fail("Judul tugas wajib diisi.");
  if (!opensAt || !dueAt) return fail("Isi tanggal buka dan tenggat pengumpulan.", { ...(opensAt ? {} : { opens_at: "Wajib diisi." }), ...(dueAt ? {} : { due_at: "Wajib diisi." }) });
  if (opensAt > dueAt) return fail("Tanggal buka harus sebelum tenggat.", { opens_at: "Harus sebelum tenggat." });
  // Batas berkas per tugas (R-14): 1-10 berkas, 1-10 MB per berkas
  const maxFiles = Number(text(formData, "max_files") || 3);
  const maxFileMb = Number(text(formData, "max_file_mb") || 5);
  if (!Number.isInteger(maxFiles) || maxFiles < 1 || maxFiles > 10) return fail("Jumlah berkas 1 sampai 10.", { max_files: "1 sampai 10." });
  if (!Number.isInteger(maxFileMb) || maxFileMb < 1 || maxFileMb > 10) return fail("Ukuran berkas 1 sampai 10 MB.", { max_file_mb: "1 sampai 10 MB." });

  let existing: Attachment | null = null;
  if (taskId) {
    const [data] = await db((tx) => tx.tasks.findMany({ where: { id: taskId }, select: { file_path: true, file_name: true, link_url: true } }));
    existing = data ? { ...data, file_size: null } : null;
  }
  const attachment = await readAttachment(formData, "materi", taId, viewer.id, existing);
  if ("error" in attachment) return fail(attachment.error);
  const { file_path, file_name, link_url } = attachment.value;

  const submissionTypes = formData.getAll("submission_types").filter(isSubmissionType);
  if (submissionTypes.length === 0) return fail("Pilih minimal satu jenis pengumpulan: berkas, tautan, atau teks.");

  const values = {
    title,
    instructions: text(formData, "instructions") || null,
    opens_at: opensAt,
    due_at: dueAt,
    allow_late: formData.get("allow_late") === "1",
    max_files: maxFiles,
    max_file_mb: maxFileMb,
    nilai_tampil: formData.get("nilai_tampil") === "1",
    submission_types: [...new Set(submissionTypes)],
    is_published: formData.get("is_published") !== "0",
    section_id: sectionOf(formData),
    file_path,
    file_name,
    link_url,
  };
  if (taskId) {
    try {
      await db((tx) => tx.tasks.updateMany({ where: { id: taskId }, data: values }));
    } catch (error) {
      return dbError(error, "Tugas belum tersimpan.");
    }
    await removeFile("materi", attachment.removedPath);
    redirect(`/guru/kelas/${taId}/tugas/${taskId}`);
  }
  let newId: string;
  try {
    newId = (await db((tx) => tx.tasks.create({ data: { ...values, ta_id: taId }, select: { id: true } }))).id;
  } catch (error) {
    return dbError(error, "Tugas belum bisa dibuat.");
  }
  redirect(`/guru/kelas/${taId}/tugas/${newId}?baru=1`);
}

export async function deleteTask(taId: string, taskId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  const count = await db((tx) => tx.submissions.count({ where: { task_id: taskId } }));
  if (count) return fail("Tugas yang sudah dikumpulkan siswa tidak bisa dihapus. Sembunyikan saja dari siswa.");
  let path: string | null = null;
  try {
    path = await db(async (tx) => {
      const [data] = await tx.tasks.findMany({ where: { id: taskId }, select: { file_path: true } });
      await tx.tasks.deleteMany({ where: { id: taskId } });
      return data?.file_path ?? null;
    });
  } catch (error) {
    return dbError(error, "Tugas belum bisa dihapus.");
  }
  await removeFile("materi", path);
  redirect(`/guru/kelas/${taId}/minggu`);
}

// Setelah menilai, mengembalikan, atau membebaskan, kartu siswa bisa hilang dari
// daftar yang sedang disaring sehingga pesan di formulirnya ikut hilang. Pesan
// dibawa lewat alamat halaman penilaian yang sedang dibuka (hanya jalur /guru/kelas/).
function backToGrading(formData: FormData, info: string): never | void {
  const back = text(formData, "kembali");
  if (!/^\/guru\/kelas\/[0-9a-f-]{36}\/tugas\/[0-9a-f-]{36}(\?[\w=&-]*)?$/i.test(back)) return;
  const url = new URL(back, "http://x");
  url.searchParams.set("info", info);
  redirect(`${url.pathname}${url.search}`);
}

export async function gradeSubmission(submissionId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const raw = text(formData, "score").replace(",", ".");
  const score = raw === "" ? null : Number(raw);
  if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) return fail("Nilai harus 0 sampai 100.");
  try {
    await db((tx) => tx.submissions.updateMany({ where: { id: submissionId }, data: { score, feedback: text(formData, "feedback") || null } }));
  } catch (error) {
    return dbError(error, "Nilai belum tersimpan.");
  }
  backToGrading(formData, score === null ? "nilai-kosong" : "dinilai");
  refresh();
  return ok(score === null ? "Nilai dikosongkan." : "Nilai tersimpan. Jawaban siswa kini terkunci.");
}

// Kembalikan untuk revisi (US-06): nilai dikosongkan, komentar tetap sebagai
// petunjuk revisi, dan siswa bisa mengirim ulang walau tenggat sudah lewat.
export async function returnSubmission(submissionId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const feedback = text(formData, "feedback");
  try {
    const { count } = await db((tx) =>
      tx.submissions.updateMany({
        where: { id: submissionId },
        data: { returned_at: new Date(), score: null, ...(feedback ? { feedback } : {}) },
      }),
    );
    if (!count) return fail("Pengumpulan tidak ditemukan.");
  } catch (error) {
    return dbError(error, "Jawaban belum bisa dikembalikan.");
  }
  backToGrading(formData, "dikembalikan");
  refresh();
  return ok("Jawaban dikembalikan untuk revisi. Siswa bisa mengirim ulang.");
}

// Bebaskan siswa dari tugas (US-06), mis. sakit lama: tidak dihitung di rekapnya
export async function setTaskExemption(taskId: string, studentId: string, exempt: boolean, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  try {
    await db((tx) =>
      exempt
        ? tx.task_exemptions.createMany({ data: [{ task_id: taskId, student_id: studentId }], skipDuplicates: true })
        : tx.task_exemptions.deleteMany({ where: { task_id: taskId, student_id: studentId } }),
    );
  } catch (error) {
    return dbError(error, "Pembebasan belum tersimpan.");
  }
  backToGrading(formData, exempt ? "dibebaskan" : "bebas-batal");
  refresh();
  return ok(exempt ? "Siswa dibebaskan dari tugas ini." : "Pembebasan dibatalkan. Tugas kembali dihitung.");
}

// Tampilkan atau sembunyikan nilai dan komentar tugas dari siswa (R-18)
export async function setTaskScoresVisible(taId: string, taskId: string, visible: boolean, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  try {
    await db((tx) => tx.tasks.updateMany({ where: { id: taskId, ta_id: taId }, data: { nilai_tampil: visible } }));
  } catch (error) {
    return dbError(error, "Setelan nilai belum tersimpan.");
  }
  refresh();
  return ok(visible ? "Nilai dan komentar kini terlihat siswa." : "Nilai dan komentar disembunyikan dari siswa.");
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
  // US-08: durasi, jadwal buka, dan jadwal tutup wajib
  if (!Number.isInteger(duration) || duration < 1 || duration > 240) return fail("Durasi 1 sampai 240 menit.", { duration_minutes: "1 sampai 240 menit." });
  if (!opensAt || !closesAt) {
    return fail("Isi jadwal buka dan jadwal tutup kuis.", { ...(opensAt ? {} : { opens_at: "Wajib diisi." }), ...(closesAt ? {} : { closes_at: "Wajib diisi." }) });
  }
  if (closesAt <= opensAt) return fail("Waktu tutup harus setelah waktu buka.", { closes_at: "Harus setelah waktu buka." });

  // Urutan soal dan pilihan selalu diacak per siswa (R-19), jadi tidak ada setelannya
  const values = {
    title,
    description: text(formData, "description") || null,
    duration_minutes: duration,
    opens_at: opensAt,
    closes_at: closesAt,
    section_id: sectionOf(formData),
    nilai_tampil: formData.get("nilai_tampil") !== "0",
  };
  if (quizId) {
    try {
      await db((tx) => tx.quizzes.updateMany({ where: { id: quizId }, data: values }));
    } catch (error) {
      return dbError(error, "Pengaturan kuis belum tersimpan.");
    }
    refresh();
    return ok("Pengaturan kuis tersimpan.");
  }
  let newId: string;
  try {
    newId = (await db((tx) => tx.quizzes.create({ data: { ...values, ta_id: taId }, select: { id: true } }))).id;
  } catch (error) {
    return dbError(error, "Kuis belum bisa dibuat.");
  }
  redirect(`/guru/kelas/${taId}/kuis/${newId}`);
}

async function quizHasAttempts(quizId: string) {
  return Boolean(await db((tx) => tx.quiz_attempts.count({ where: { quiz_id: quizId } })));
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

  try {
    // Soal dan kuncinya satu transaksi; database memeriksa di akhir transaksi bahwa soal PG punya kunci
    await db(async (tx) => {
      const [last] = await tx.quiz_questions.findMany({ where: { quiz_id: quizId }, select: { position: true }, orderBy: { position: "desc" }, take: 1 });
      const row = await tx.quiz_questions.create({
        data: { quiz_id: quizId, type, prompt, options: options ?? Prisma.DbNull, points, position: (last?.position ?? 0) + 1 },
        select: { id: true },
      });
      if (correct !== null) await tx.quiz_answer_keys.createMany({ data: [{ question_id: row.id, correct_index: correct }] });
    });
  } catch (error) {
    return dbError(error, "Soal belum tersimpan.");
  }
  refresh();
  return ok("Soal ditambahkan.");
}

export async function deleteQuestion(quizId: string, questionId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  if (await quizHasAttempts(quizId)) return fail("Soal tidak bisa dihapus karena sudah ada siswa yang mengerjakan.");
  try {
    await db((tx) => tx.quiz_questions.deleteMany({ where: { id: questionId, quiz_id: quizId } }));
  } catch (error) {
    return dbError(error, "Soal belum bisa dihapus.");
  }
  refresh();
  return ok("Soal dihapus.");
}

export async function setQuizPublished(quizId: string, published: boolean, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  if (published) {
    const count = await db((tx) => tx.quiz_questions.count({ where: { quiz_id: quizId } }));
    if (!count) return fail("Tambahkan minimal satu soal sebelum kuis diterbitkan.");
  }
  try {
    await db((tx) => tx.quizzes.updateMany({ where: { id: quizId }, data: { is_published: published } }));
  } catch (error) {
    return dbError(error, "Status kuis belum bisa diubah.");
  }
  refresh();
  return ok(published ? "Kuis diterbitkan. Siswa sudah bisa melihatnya." : "Kuis disembunyikan dari siswa.");
}

export async function deleteQuiz(taId: string, quizId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  if (await quizHasAttempts(quizId)) return fail("Kuis yang sudah dikerjakan siswa tidak bisa dihapus. Sembunyikan saja.");
  try {
    await db((tx) => tx.quizzes.deleteMany({ where: { id: quizId } }));
  } catch (error) {
    return dbError(error, "Kuis belum bisa dihapus.");
  }
  redirect(`/guru/kelas/${taId}/minggu`);
}

// Salin Kuis (US-08): jadi draf tanpa jadwal di ruang mapel yang dipilih
export async function duplicateQuiz(taId: string, quizId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const target = text(formData, "to_ta") || taId;
  let newId: string;
  try {
    const [row] = await db((tx) => tx.$queryRaw<{ id: string }[]>`select public.duplicate_quiz(${quizId}::uuid, ${target}::uuid) as id`);
    newId = row.id;
  } catch (error) {
    return dbError(error, "Kuis belum bisa disalin.");
  }
  redirect(`/guru/kelas/${target}/kuis/${newId}?salinan=1`);
}

// Impor soal dari teks (.txt, .docx, atau tempel): tambahan untuk soal manual.
// Teks diurai ulang di server; kuis baru selalu draf tanpa jadwal, jadi guru
// memeriksa soal dan mengisi jadwal sebelum menerbitkan.
export async function importQuiz(taId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const title = text(formData, "title");
  const raw = String(formData.get("raw_text") ?? "");
  if (!title) return fail("Judul kuis wajib diisi.", { title: "Wajib diisi." });
  if (title.length > 160) return fail("Judul kuis paling panjang 160 karakter.", { title: "Maksimal 160 karakter." });
  if (!raw.trim()) return fail("Tempel teks soal atau pilih berkas .txt/.docx terlebih dahulu.");
  if (raw.length > IMPORT_MAX_CHARS) return fail("Teks soal terlalu panjang. Bagi menjadi beberapa kuis.");

  const questions = parseQuizText(raw);
  if (!questions.length) return fail("Belum ada soal yang terbaca. Awali setiap soal dengan nomor, misalnya \"1. \".");
  if (questions.length > IMPORT_MAX_QUESTIONS) return fail(`Paling banyak ${IMPORT_MAX_QUESTIONS} soal sekali impor.`);
  const broken = questions.filter((q) => q.errors.length);
  if (broken.length) {
    const first = broken[0];
    return fail(`${broken.length} soal masih bermasalah. Soal ${first.number}: ${first.errors[0]}`);
  }

  let quizId: string;
  try {
    // Kuis, soal, dan kunci dalam satu transaksi; database memeriksa di akhir transaksi bahwa soal PG punya kunci
    quizId = await db(async (tx) => {
      const quiz = await tx.quizzes.create({
        data: { ta_id: taId, title, duration_minutes: 30, section_id: sectionOf(formData), is_published: false },
        select: { id: true },
      });
      const rows = questions.map((q, i) => ({
        id: crypto.randomUUID(),
        quiz_id: quiz.id,
        type: q.type,
        prompt: q.prompt,
        options: q.type === "pg" ? q.options : Prisma.DbNull,
        points: q.points,
        position: i + 1,
      }));
      await tx.quiz_questions.createMany({ data: rows });
      const keys = rows.flatMap((row, i) => (questions[i].correct === null ? [] : [{ question_id: row.id, correct_index: questions[i].correct! }]));
      if (keys.length) await tx.quiz_answer_keys.createMany({ data: keys });
      return quiz.id;
    });
  } catch (error) {
    return dbError(error, "Soal belum bisa diimpor.");
  }
  redirect(`/guru/kelas/${taId}/kuis/${quizId}?impor=${questions.length}`);
}

// Tampilkan atau sembunyikan nilai kuis dari siswa (US-09)
export async function setQuizScoresVisible(taId: string, quizId: string, visible: boolean, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  try {
    await db((tx) => tx.quizzes.updateMany({ where: { id: quizId, ta_id: taId }, data: { nilai_tampil: visible } }));
  } catch (error) {
    return dbError(error, "Setelan nilai belum tersimpan.");
  }
  refresh();
  return ok(visible ? "Nilai kuis kini terlihat siswa." : "Nilai kuis disembunyikan dari siswa.");
}

// Reset Percobaan (US-19): hanya guru pengampu; jawaban siswa ikut terhapus dan tercatat di log
export async function resetQuizAttempt(taId: string, quizId: string, attemptId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  try {
    await db((tx) => tx.$executeRaw`select public.reset_quiz_attempt(${attemptId}::uuid)`);
  } catch (error) {
    return dbError(error, "Percobaan belum bisa direset.");
  }
  redirect(`/guru/kelas/${taId}/kuis/${quizId}/hasil?reset=1`);
}

export async function gradeEssay(attemptId: string, questionId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const score = Number(text(formData, "score").replace(",", "."));
  if (!Number.isFinite(score)) return fail("Isi nilai berupa angka.");
  try {
    await db((tx) => tx.$executeRaw`select public.grade_essay(${attemptId}::uuid, ${questionId}::uuid, ${score}::numeric)`);
  } catch (error) {
    return dbError(error, "Nilai esai belum tersimpan.");
  }
  refresh();
  return ok("Nilai esai tersimpan.");
}

// -------------------------------------------------------------
// Presensi (US-8, R-07)
// -------------------------------------------------------------
// Presensi baru (US-10): pertemuan baru terbentuk saat presensinya disimpan,
// jadi daftar yang ditinggalkan tanpa disimpan tidak dihitung. Tanggal hanya
// hari ini atau sebelumnya (database juga memeriksanya).
export async function createMeetingWithAttendance(taId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const date = text(formData, "meeting_date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Pilih tanggal pertemuan.", { meeting_date: "Wajib diisi." });
  if (date > todayWib()) return fail("Tanggal presensi hanya boleh hari ini atau sebelumnya.", { meeting_date: "Paling lambat hari ini." });
  const rows = attendanceRows(formData);
  if (rows.length === 0) return fail("Belum ada status yang dipilih.");
  let newId: string;
  try {
    newId = await db(async (tx) => {
      const [last] = await tx.meetings.findMany({ where: { ta_id: taId }, select: { number: true }, orderBy: { number: "desc" }, take: 1 });
      const meeting = await tx.meetings.create({
        data: { ta_id: taId, number: (last?.number ?? 0) + 1, meeting_date: toDbDate(date), topic: text(formData, "topic") || null },
        select: { id: true },
      });
      await upsertAttendance(tx, meeting.id, rows);
      return meeting.id;
    });
  } catch (error) {
    return dbError(error, "Presensi belum tersimpan.");
  }
  redirect(`/guru/kelas/${taId}/presensi/${newId}?tersimpan=1`);
}

const STATUSES: AttendanceStatus[] = ["hadir", "sakit", "izin", "alpa"];

type AttendanceRow = { student_id: string; status: AttendanceStatus; note: string | null };

function attendanceRows(formData: FormData): AttendanceRow[] {
  const rows: AttendanceRow[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("status_") || typeof value !== "string") continue;
    if (!STATUSES.includes(value as AttendanceStatus)) continue;
    const studentId = key.slice("status_".length);
    rows.push({ student_id: studentId, status: value as AttendanceStatus, note: text(formData, `note_${studentId}`) || null });
  }
  return rows;
}

// Koreksi tercatat di log sebagai ID siswa dan status lama/baru (trigger audit)
function upsertAttendance(tx: Tx, meetingId: string, rows: AttendanceRow[]) {
  return tx.$executeRaw`
    insert into public.attendance (meeting_id, student_id, status, note)
    select ${meetingId}::uuid, r.student_id, r.status, r.note
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
      as r (student_id uuid, status public.attendance_status, note text)
    on conflict (meeting_id, student_id) do update set status = excluded.status, note = excluded.note`;
}

export async function saveAttendance(meetingId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("guru");
  const rows = attendanceRows(formData);
  if (rows.length === 0) return fail("Belum ada status yang dipilih.");
  const topic = formData.get("topic");
  try {
    await db(async (tx) => {
      if (typeof topic === "string") {
        await tx.meetings.updateMany({ where: { id: meetingId }, data: { topic: topic.trim() || null } });
      }
      await upsertAttendance(tx, meetingId, rows);
    });
  } catch (error) {
    return dbError(error, "Presensi belum tersimpan.");
  }
  refresh();
  return ok(`Presensi ${rows.length} siswa tersimpan.`);
}

export async function deleteMeeting(taId: string, meetingId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  try {
    await db((tx) => tx.meetings.deleteMany({ where: { id: meetingId } }));
  } catch (error) {
    return dbError(error, "Pertemuan belum bisa dihapus.");
  }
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
  try {
    await db(async (tx) => {
      if (notes.length) {
        await tx.$executeRaw`
          insert into public.catatan_wali (class_id, student_id, catatan)
          select ${classId}::uuid, r.student_id, r.catatan
          from jsonb_to_recordset(${JSON.stringify(notes)}::jsonb) as r (student_id uuid, catatan text)
          on conflict (class_id, student_id) do update set catatan = excluded.catatan`;
      }
      if (cleared.length) await tx.catatan_wali.deleteMany({ where: { class_id: classId, student_id: { in: cleared } } });
    });
  } catch (error) {
    return dbError(error, "Catatan belum tersimpan.");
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
    tanggal: toDbDate(tanggal),
    jenis: jenis as keyof typeof JENIS_HAFALAN,
    surah,
    ayat_mulai: ayatMulai,
    ayat_selesai: ayatSelesai,
    predikat,
    catatan: text(formData, "catatan").slice(0, 500) || null,
  };
  if (entryId) {
    let changed = 0;
    try {
      changed = (await db((tx) => tx.hafalan.updateMany({ where: { id: entryId, class_id: classId }, data: values }))).count;
    } catch (error) {
      return dbError(error, "Catatan hafalan belum tersimpan.");
    }
    if (!changed) return fail("Hanya ustadz yang mencatat yang bisa mengubah entri ini.");
    redirect(`/guru/tahfiz/${classId}?tersimpan=1`);
  }
  try {
    await db((tx) => tx.hafalan.createMany({ data: [{ ...values, class_id: classId, student_id: studentId }] }));
  } catch (error) {
    return dbError(error, "Catatan hafalan belum tersimpan.");
  }
  refresh();
  return ok("Setoran tercatat.");
}

export async function deleteHafalan(classId: string, entryId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("guru");
  let removed = 0;
  try {
    removed = (await db((tx) => tx.hafalan.deleteMany({ where: { id: entryId, class_id: classId } }))).count;
  } catch (error) {
    return dbError(error, "Catatan belum bisa dihapus.");
  }
  if (!removed) return fail("Hanya ustadz yang mencatat yang bisa menghapus entri ini.");
  refresh();
  return ok("Catatan dihapus.");
}
