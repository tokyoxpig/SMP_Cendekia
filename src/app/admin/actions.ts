"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole, requireSuperAdmin, type Viewer } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbError, fail, ok, okWith, type ActionState } from "@/lib/action-state";
import { USERNAME_PATTERN, normalizeUsername, usernameToEmail } from "@/lib/auth/username";
import { generatePassword } from "@/lib/auth/password";
import { normalizeWa } from "@/lib/phone";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";
import { renderAccountListPdf } from "@/lib/pdf/account-list";
import type { AccountList, NewAccount } from "@/lib/account-list";
import { SUBJECT_COLORS } from "@/lib/types";

// Semua aksi di file ini hanya untuk Admin Sekolah (TR-02).
// Penulisan data memakai sesi admin (bukan kunci rahasia) agar RLS berlaku
// dan log audit mencatat siapa yang mengubah. Kunci rahasia hanya untuk Supabase Auth.

const BAN_FOREVER = "876000h"; // ±100 tahun

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optional(formData: FormData, key: string) {
  const value = text(formData, key);
  return value === "" ? null : value;
}

// Akun ber-peran admin hanya boleh diubah Super Admin (US-16, R-05).
// RLS juga menolaknya; pemeriksaan ini memberi pesan yang jelas dan menjaga
// panggilan Supabase Auth (kunci rahasia) yang tidak melewati RLS.
const ONLY_SUPER = "Akun Admin hanya bisa dikelola Super Admin.";
async function guardAdminTarget(viewer: Viewer, userId: string) {
  if (viewer.isSuperAdmin || userId === viewer.id) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  return data?.role === "admin" ? fail(ONLY_SUPER) : null;
}

// -------------------------------------------------------------
// Akun pengguna (R-01, R-10, US-1)
// -------------------------------------------------------------

const userSchema = z.object({
  role: z.enum(ROLES),
  full_name: z.string().min(1, "Nama wajib diisi.").max(120),
  username: z.string().regex(USERNAME_PATTERN, "Username 3-32 karakter: huruf kecil, angka, titik, atau garis bawah."),
  password: z.string().min(8, "Kata sandi awal minimal 8 karakter."),
  nomor_induk: z.string().max(40).nullable(),
  gender: z.enum(["L", "P"]).nullable(),
  phone: z.string().max(30).nullable(),
});

type NewUser = z.infer<typeof userSchema>;

async function createAccount(input: NewUser) {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: usernameToEmail(input.username),
    password: input.password,
    email_confirm: true,
    app_metadata: { role: input.role },
    user_metadata: { full_name: input.full_name },
  });
  if (error || !data.user) {
    const taken = /already|exists|registered/i.test(error?.message ?? "");
    return { error: taken ? `Username "${input.username}" sudah dipakai.` : "Akun belum bisa dibuat. Coba lagi." };
  }

  const supabase = await createClient();
  const { error: profileError } = await supabase.from("profiles").insert({
    id: data.user.id,
    role: input.role,
    username: input.username,
    full_name: input.full_name,
    nomor_induk: input.nomor_induk,
    gender: input.gender,
    phone: input.phone,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: profileError.code === "23505" ? `Username "${input.username}" sudah dipakai.` : "Profil belum bisa disimpan." };
  }
  return { id: data.user.id };
}

// Daftar akun baru (R-03): PDF dibuat di server dan dikirim sekali bersama respons,
// tidak disimpan. Pembuatannya dicatat di log tanpa kata sandi.
async function accountList(accounts: NewAccount[], judul: string, sumber: string, gagal: string[] = [], catatan: string[] = []): Promise<AccountList> {
  let pdf: string | null = null;
  if (accounts.length) {
    try {
      pdf = Buffer.from(await renderAccountListPdf(accounts, judul)).toString("base64");
    } catch {
      pdf = null; // daftar tetap tampil di layar walau PDF gagal dibuat
    }
    const supabase = await createClient();
    await supabase.rpc("log_event", {
      p_entity: "daftar_akun",
      p_record: accounts.length === 1 ? accounts[0].id : null,
      p_data: { sumber, jumlah: accounts.length, username: accounts.slice(0, 20).map((a) => a.username).join(", ") },
    });
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  return { accounts, gagal, catatan, pdf, pdfName: `daftar-akun-${stamp}.pdf` };
}

// Kata sandi awal dibuat acak oleh server dan hanya tampil sekali (R-03)
export async function createUser(_prev: ActionState<AccountList>, formData: FormData): Promise<ActionState<AccountList>> {
  const viewer = await requireRole("admin");
  if (text(formData, "role") === "admin" && !viewer.isSuperAdmin) return fail(ONLY_SUPER);
  const password = generatePassword();
  const parsed = userSchema.safeParse({
    role: text(formData, "role"),
    full_name: text(formData, "full_name"),
    username: normalizeUsername(text(formData, "username")),
    password,
    nomor_induk: optional(formData, "nomor_induk"),
    gender: optional(formData, "gender"),
    phone: optional(formData, "phone"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Periksa kembali isian.");

  const result = await createAccount(parsed.data);
  if ("error" in result) return fail(result.error ?? "Akun belum bisa dibuat.");

  const catatan: string[] = [];
  let keterangan = ROLE_LABEL[parsed.data.role];
  const classId = optional(formData, "class_id");
  if (parsed.data.role === "siswa" && classId) {
    const supabase = await createClient();
    const [{ error }, { data: kelas }] = await Promise.all([
      supabase.from("class_students").insert({ class_id: classId, student_id: result.id }),
      supabase.from("classes").select("nama").eq("id", classId).maybeSingle(),
    ]);
    if (error) catatan.push("Siswa belum masuk kelas. Atur kelasnya di halaman data pengguna.");
    else if (kelas) keterangan = `Kelas ${kelas.nama}`;
  }
  refresh();
  const account = { id: result.id, nama: parsed.data.full_name, username: parsed.data.username, kataSandi: password, keterangan };
  return okWith(`Akun "${parsed.data.username}" dibuat.`, await accountList([account], `Akun ${parsed.data.full_name}`, "formulir", [], catatan));
}

export async function updateProfile(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireRole("admin");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  const fullName = text(formData, "full_name");
  if (!fullName) return fail("Nama wajib diisi.");
  const gender = optional(formData, "gender");
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      nomor_induk: optional(formData, "nomor_induk"),
      gender: gender === "L" || gender === "P" ? gender : null,
      phone: optional(formData, "phone"),
    })
    .eq("id", userId);
  if (error) return dbError(error, "Perubahan belum tersimpan.");
  refresh();
  return ok("Data pengguna tersimpan.");
}

export async function setUserActive(userId: string, active: boolean, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  if (userId === viewer.id && !active) return fail("Kamu tidak bisa menonaktifkan akunmu sendiri.");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", userId);
  if (error) return dbError(error, "Status akun belum bisa diubah.");
  // Blokir juga di Supabase Auth agar sesi lama tidak bisa diperpanjang
  await createAdminClient().auth.admin.updateUserById(userId, { ban_duration: active ? "none" : BAN_FOREVER });
  refresh();
  return ok(active ? "Akun diaktifkan kembali." : "Akun dinonaktifkan. Pengguna tidak bisa masuk lagi.");
}

// R-10: data tidak benar-benar dihapus, hanya ditandai agar riwayat tetap ada
export async function softDeleteUser(userId: string, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  if (userId === viewer.id) return fail("Kamu tidak bisa menghapus akunmu sendiri.");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ is_active: false, deleted_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) return dbError(error, "Pengguna belum bisa dihapus.");
  await createAdminClient().auth.admin.updateUserById(userId, { ban_duration: BAN_FOREVER });
  redirect("/admin/pengguna?dihapus=1");
}

// Reset kata sandi guru/siswa oleh Admin (R-05): sandi acak, tampil sekali, tercatat di log.
// Akun Admin hanya direset Super Admin lewat menu Akun Admin.
export async function resetPassword(userId: string, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  if (userId === viewer.id) return fail("Ganti kata sandimu sendiri lewat menu Akun.");
  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role, username").eq("id", userId).maybeSingle();
  if (!target) return fail("Pengguna tidak ditemukan.");
  if (target.role === "admin") return fail(viewer.isSuperAdmin ? "Reset kata sandi Admin lewat menu Akun Admin." : ONLY_SUPER);
  const password = generatePassword();
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
  if (error) return fail("Kata sandi belum bisa direset.");
  // Dicatat tanpa kata sandinya (R-28)
  await supabase.rpc("log_event", { p_entity: "akun", p_record: userId, p_data: { aksi: "reset kata sandi", username: target.username } });
  return ok(`Kata sandi baru untuk "${target.username}": ${password}. Catat sekarang; kata sandi ini tidak bisa dilihat lagi.`);
}

export async function setStudentClass(studentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const classId = optional(formData, "class_id");
  const supabase = await createClient();
  const { data: semester } = await supabase.from("semesters").select("id").eq("is_active", true).maybeSingle();
  if (!semester) return fail("Belum ada semester aktif.");

  const { data: current } = await supabase
    .from("class_students")
    .select("class_id, classes!inner(semester_id)")
    .eq("student_id", studentId)
    .eq("classes.semester_id", semester.id);
  for (const row of current ?? []) {
    await supabase.from("class_students").delete().eq("class_id", row.class_id).eq("student_id", studentId);
  }
  if (classId) {
    const { error } = await supabase.from("class_students").insert({ class_id: classId, student_id: studentId });
    if (error) return dbError(error, "Kelas belum bisa disimpan.");
  }
  refresh();
  return ok(classId ? "Kelas siswa tersimpan." : "Siswa dikeluarkan dari kelas.");
}

// Data wali siswa (R-26, TR-13): nama wali dan nomor WhatsApp, tidak terbaca siswa
export async function saveGuardian(studentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const wa = normalizeWa(text(formData, "wa_wali"));
  if ("error" in wa) return fail(wa.error, { wa_wali: wa.error });
  const nama = optional(formData, "nama_wali");
  const supabase = await createClient();
  const { error } = await supabase
    .from("student_guardians")
    .upsert({ student_id: studentId, nama_wali: nama, wa_wali: wa.value }, { onConflict: "student_id" });
  if (error) return dbError(error, "Data wali belum tersimpan.");
  refresh();
  return ok("Data wali tersimpan.");
}

// -------------------------------------------------------------
// Akun Admin, khusus Super Admin (US-16, R-05, R-06)
// Kata sandi dibuat acak dan hanya tampil sekali di pesan ini;
// tidak disimpan di mana pun selain hash Supabase Auth.
// -------------------------------------------------------------
export async function createAdminAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSuperAdmin();
  const password = generatePassword();
  const parsed = userSchema.safeParse({
    role: "admin" as Role,
    full_name: text(formData, "full_name"),
    username: normalizeUsername(text(formData, "username")),
    password,
    nomor_induk: null,
    gender: null,
    phone: optional(formData, "phone"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Periksa kembali isian.");
  const result = await createAccount(parsed.data);
  if ("error" in result) return fail(result.error ?? "Akun belum bisa dibuat.");
  refresh();
  return ok(
    `Akun Admin "${parsed.data.username}" dibuat. Kata sandi awal: ${password}. Catat sekarang; kata sandi ini tidak bisa dilihat lagi.`,
  );
}

export async function resetAdminPassword(userId: string, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireSuperAdmin();
  if (userId === viewer.id) return fail("Ganti kata sandimu sendiri lewat menu Akun.");
  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role, username").eq("id", userId).maybeSingle();
  if (target?.role !== "admin") return fail("Akun Admin tidak ditemukan.");
  const password = generatePassword();
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
  if (error) return fail("Kata sandi belum bisa direset.");
  // Dicatat tanpa kata sandinya (R-28)
  await supabase.rpc("log_event", { p_entity: "akun_admin", p_record: userId, p_data: { aksi: "reset kata sandi", username: target.username } });
  return ok(`Kata sandi baru untuk "${target.username}": ${password}. Catat sekarang; kata sandi ini tidak bisa dilihat lagi.`);
}

// Impor siswa dari CSV (Required Data #6).
// Kolom: nama,username,nis,jenis_kelamin,kelas. Kata sandi awal selalu dibuat acak
// dan hanya tercetak di PDF daftar akun (R-03).
export async function importStudents(_prev: ActionState<AccountList>, formData: FormData): Promise<ActionState<AccountList>> {
  await requireRole("admin");
  const file = formData.get("file");
  let raw = text(formData, "csv");
  if (!raw && file instanceof File && file.size > 0) {
    if (file.size > 1024 * 1024) return fail("Berkas CSV maksimal 1 MB.");
    raw = await file.text();
  }
  if (!raw) return fail("Pilih berkas CSV atau tempel isinya.");

  // Buang BOM dari Excel ("CSV UTF-8") dan baris petunjuk "sep=;" bila ada
  const lines = raw
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^sep=.$/i.test(l));
  const delimiter = (lines[0]?.match(/;/g)?.length ?? 0) > (lines[0]?.match(/,/g)?.length ?? 0) ? ";" : ",";
  const header = lines[0].split(delimiter).map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (col("nama") < 0 || col("username") < 0) {
    return fail('Baris pertama harus berisi judul kolom, minimal "nama" dan "username".');
  }

  const supabase = await createClient();
  const { data: semester } = await supabase.from("semesters").select("id").eq("is_active", true).maybeSingle();
  const { data: classes } = semester
    ? await supabase.from("classes").select("id, nama").eq("semester_id", semester.id).is("deleted_at", null)
    : { data: [] as { id: string; nama: string }[] };
  const classByName = new Map((classes ?? []).map((c) => [c.nama.toUpperCase(), c.id]));

  const errors: string[] = [];
  const notes: string[] = [];
  const accounts: NewAccount[] = [];
  if (col("kata_sandi") >= 0) notes.push("Kolom kata_sandi diabaikan; kata sandi awal dibuat acak oleh sistem.");
  for (const [index, line] of lines.slice(1).entries()) {
    const cells = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ""));
    const get = (name: string) => (col(name) >= 0 ? cells[col(name)] ?? "" : "");
    const rowNo = index + 2;
    const gender = get("jenis_kelamin").toUpperCase();
    const parsed = userSchema.safeParse({
      role: "siswa" as Role,
      full_name: get("nama"),
      username: normalizeUsername(get("username")),
      password: generatePassword(),
      nomor_induk: get("nis") || null,
      gender: gender === "L" || gender === "P" ? gender : null,
      phone: null,
    });
    if (!parsed.success) {
      errors.push(`Baris ${rowNo}: ${parsed.error.issues[0]?.message}`);
      continue;
    }
    const result = await createAccount(parsed.data);
    if ("error" in result) {
      errors.push(`Baris ${rowNo}: ${result.error}`);
      continue;
    }
    let keterangan = "Tanpa kelas";
    const className = get("kelas").toUpperCase();
    if (className) {
      const classId = classByName.get(className);
      if (classId) {
        const { error } = await supabase.from("class_students").insert({ class_id: classId, student_id: result.id });
        if (error) notes.push(`Baris ${rowNo}: siswa dibuat, tetapi belum masuk kelas ${get("kelas")}.`);
        else keterangan = `Kelas ${className}`;
      } else notes.push(`Baris ${rowNo}: kelas "${get("kelas")}" tidak ditemukan, siswa dibuat tanpa kelas.`);
    }
    accounts.push({ id: result.id, nama: parsed.data.full_name, username: parsed.data.username, kataSandi: parsed.data.password, keterangan });
  }

  refresh();
  const data = await accountList(accounts, `Impor CSV, ${accounts.length} siswa`, "impor CSV", errors, notes);
  if (!accounts.length) {
    return { error: errors.length ? "Tidak ada siswa yang berhasil dibuat." : "Berkas tidak berisi baris data.", data, at: Date.now() };
  }
  return okWith(`${accounts.length} siswa berhasil dibuat${errors.length ? `, ${errors.length} baris gagal` : ""}.`, data);
}

// -------------------------------------------------------------
// Semester (US-3)
// -------------------------------------------------------------
export async function createSemester(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const tahun = text(formData, "tahun_ajaran");
  const periode = text(formData, "periode");
  if (!/^\d{4}\/\d{4}$/.test(tahun)) return fail("Tahun ajaran ditulis seperti 2026/2027.");
  if (periode !== "Ganjil" && periode !== "Genap") return fail("Pilih periode Ganjil atau Genap.");
  const supabase = await createClient();
  const { error } = await supabase.from("semesters").insert({
    tahun_ajaran: tahun,
    periode,
    starts_on: optional(formData, "starts_on"),
    ends_on: optional(formData, "ends_on"),
  });
  if (error) return dbError(error, "Semester belum bisa dibuat.");
  refresh();
  return ok(`Semester ${periode} ${tahun} dibuat. Aktifkan bila sudah siap dipakai.`);
}

export async function activateSemester(semesterId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.rpc("activate_semester", { p_semester: semesterId });
  if (error) return dbError(error, "Semester belum bisa diaktifkan.");
  refresh();
  return ok("Semester aktif diganti. Guru dan siswa kini hanya melihat kelas di semester ini.");
}

// -------------------------------------------------------------
// Mata pelajaran
// -------------------------------------------------------------
const subjectSchema = z.object({
  kode: z.string().regex(/^[A-Z0-9-]{2,12}$/, "Kode 2-12 huruf kapital/angka, misalnya IPA atau B-ARAB."),
  nama: z.string().min(1, "Nama mata pelajaran wajib diisi.").max(80),
  color: z.enum(SUBJECT_COLORS),
});

export async function saveSubject(subjectId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = subjectSchema.safeParse({
    kode: text(formData, "kode").toUpperCase(),
    nama: text(formData, "nama"),
    color: text(formData, "color") || "daun",
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Periksa kembali isian.");
  const supabase = await createClient();
  const { error } = subjectId
    ? await supabase.from("subjects").update(parsed.data).eq("id", subjectId)
    : await supabase.from("subjects").insert(parsed.data);
  if (error) return dbError(error, "Mata pelajaran belum tersimpan.");
  refresh();
  return ok(subjectId ? "Mata pelajaran diperbarui." : `Mata pelajaran ${parsed.data.nama} ditambahkan.`);
}

export async function deleteSubject(subjectId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("subjects").update({ deleted_at: new Date().toISOString() }).eq("id", subjectId);
  if (error) return dbError(error, "Mata pelajaran belum bisa dihapus.");
  refresh();
  return ok("Mata pelajaran dihapus dari daftar.");
}

// -------------------------------------------------------------
// Kelas
// -------------------------------------------------------------
export async function saveClass(classId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const nama = text(formData, "nama").toUpperCase();
  const tingkat = Number(text(formData, "tingkat"));
  if (!/^(VII|VIII|IX)-[A-Z0-9]{1,3}$/.test(nama)) return fail("Nama kelas ditulis seperti VII-A, VIII-B, atau IX-C.");
  if (![7, 8, 9].includes(tingkat)) return fail("Pilih tingkat kelas.");
  const supabase = await createClient();
  const values = { nama, tingkat, wali_kelas_id: optional(formData, "wali_kelas_id") };
  if (classId) {
    const { error } = await supabase.from("classes").update(values).eq("id", classId);
    if (error) return dbError(error, "Kelas belum tersimpan.");
    refresh();
    return ok("Data kelas diperbarui.");
  }
  const { data: semester } = await supabase.from("semesters").select("id").eq("is_active", true).maybeSingle();
  if (!semester) return fail("Aktifkan semester terlebih dahulu di menu Semester.");
  const { error } = await supabase.from("classes").insert({ ...values, semester_id: semester.id });
  if (error) return dbError(error, "Kelas belum bisa dibuat.");
  // Tetap di halaman Kelas: admin ditanya apakah mau menambah kelas lagi
  refresh();
  return ok(`Kelas ${nama} ditambahkan.`);
}

export async function deleteClass(classId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("classes").update({ deleted_at: new Date().toISOString() }).eq("id", classId);
  if (error) return dbError(error, "Kelas belum bisa dihapus.");
  redirect("/admin/kelas");
}

export async function addStudentsToClass(classId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const ids = formData.getAll("student_id").map(String).filter(Boolean);
  if (ids.length === 0) return fail("Pilih minimal satu siswa.");
  const supabase = await createClient();
  const { error } = await supabase.from("class_students").insert(ids.map((id) => ({ class_id: classId, student_id: id })));
  if (error) return dbError(error, "Siswa belum bisa ditambahkan.");
  refresh();
  return ok(`${ids.length} siswa ditambahkan ke kelas.`);
}

export async function removeStudentFromClass(classId: string, studentId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("class_students").delete().eq("class_id", classId).eq("student_id", studentId);
  if (error) return dbError(error, "Siswa belum bisa dikeluarkan.");
  refresh();
  return ok("Siswa dikeluarkan dari kelas.");
}

// -------------------------------------------------------------
// Guru pengampu (kelas-mapel)
// -------------------------------------------------------------
export async function saveAssignment(assignmentId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const teacherId = text(formData, "teacher_id");
  if (!teacherId) return fail("Pilih guru pengampu.");
  const supabase = await createClient();
  if (assignmentId) {
    const { error } = await supabase
      .from("teaching_assignments")
      .update({ teacher_id: teacherId })
      .eq("id", assignmentId);
    if (error) return dbError(error, "Perubahan belum tersimpan.");
    refresh();
    return ok("Pengampu diperbarui.");
  }
  const subjectId = text(formData, "subject_id");
  if (!subjectId) return fail("Pilih mata pelajaran.");

  // Sekaligus untuk semua kelas di satu tingkat (mis. semua kelas VIII)
  if (text(formData, "target") === "tingkat") {
    const tingkat = Number(text(formData, "tingkat"));
    if (![7, 8, 9].includes(tingkat)) return fail("Pilih tingkat kelas.");
    const { data: semester } = await supabase.from("semesters").select("id").eq("is_active", true).maybeSingle();
    if (!semester) return fail("Aktifkan semester terlebih dahulu.");
    const { data: classes } = await supabase
      .from("classes")
      .select("id, nama")
      .eq("semester_id", semester.id)
      .eq("tingkat", tingkat)
      .is("deleted_at", null);
    if (!classes?.length) return fail("Belum ada kelas di tingkat ini.");
    const { data: existing } = await supabase
      .from("teaching_assignments")
      .select("class_id")
      .eq("subject_id", subjectId)
      .is("deleted_at", null)
      .in("class_id", classes.map((c) => c.id));
    const taken = new Set((existing ?? []).map((e) => e.class_id));
    const targets = classes.filter((c) => !taken.has(c.id));
    if (targets.length) {
      const { error } = await supabase
        .from("teaching_assignments")
        .insert(targets.map((c) => ({ class_id: c.id, subject_id: subjectId, teacher_id: teacherId })));
      if (error) return dbError(error, "Pengampu belum bisa disimpan.");
    }
    refresh();
    const skipped = classes.length - targets.length;
    if (!targets.length) return fail("Semua kelas di tingkat ini sudah punya pengampu untuk mata pelajaran tersebut.");
    return ok(
      `Pengampu ditetapkan di ${targets.length} kelas.` + (skipped ? ` ${skipped} kelas dilewati karena sudah punya pengampu.` : ""),
    );
  }

  const classId = text(formData, "class_id");
  if (!classId) return fail("Pilih kelas.");
  const { error } = await supabase
    .from("teaching_assignments")
    .insert({ class_id: classId, subject_id: subjectId, teacher_id: teacherId });
  if (error) {
    if (error.code === "23505") return fail("Mata pelajaran ini sudah punya guru pengampu di kelas tersebut.");
    return dbError(error, "Pengampu belum bisa disimpan.");
  }
  refresh();
  return ok("Guru pengampu ditetapkan.");
}

// Salin semua mata pelajaran + pengampu satu kelas ke kelas lain yang setingkat.
// Mata pelajaran yang sudah ada di kelas tujuan dilewati (tidak ditimpa).
export async function duplicateAssignments(fromClassId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data: from } = await supabase.from("classes").select("id, nama, tingkat, semester_id").eq("id", fromClassId).maybeSingle();
  if (!from) return fail("Kelas tidak ditemukan.");
  const [{ data: source }, { data: siblings }] = await Promise.all([
    supabase.from("teaching_assignments").select("subject_id, teacher_id").eq("class_id", fromClassId).is("deleted_at", null),
    supabase
      .from("classes")
      .select("id")
      .eq("semester_id", from.semester_id)
      .eq("tingkat", from.tingkat)
      .neq("id", fromClassId)
      .is("deleted_at", null),
  ]);
  if (!source?.length) return fail(`Kelas ${from.nama} belum punya mata pelajaran untuk disalin.`);
  if (!siblings?.length) return fail("Belum ada kelas lain di tingkat yang sama.");
  const { data: existing } = await supabase
    .from("teaching_assignments")
    .select("class_id, subject_id")
    .is("deleted_at", null)
    .in("class_id", siblings.map((c) => c.id));
  const taken = new Set((existing ?? []).map((e) => `${e.class_id}:${e.subject_id}`));
  const rows = siblings.flatMap((c) =>
    source.filter((s) => !taken.has(`${c.id}:${s.subject_id}`)).map((s) => ({ class_id: c.id, ...s })),
  );
  if (!rows.length) return ok("Semua kelas setingkat sudah punya mata pelajaran yang sama. Tidak ada yang disalin.");
  const { error } = await supabase.from("teaching_assignments").insert(rows);
  if (error) return dbError(error, "Pengampu belum bisa disalin.");
  refresh();
  return ok(`${rows.length} pengampu disalin ke ${siblings.length} kelas setingkat.`);
}

export async function deleteAssignment(assignmentId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase
    .from("teaching_assignments")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", assignmentId);
  if (error) return dbError(error, "Pengampu belum bisa dihapus.");
  refresh();
  return ok("Mata pelajaran dilepas dari kelas.");
}

// -------------------------------------------------------------
// Salin semester dan kenaikan kelas (US-18, R-12)
// -------------------------------------------------------------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidOrNull = (value: string) => (UUID.test(value) ? value : null);

export async function copySemesterSetup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const from = uuidOrNull(text(formData, "from_semester"));
  if (!from) return fail("Pilih semester sumber.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_semester_setup", {
    p_from: from,
    p_with_students: formData.get("with_students") === "1",
  });
  if (error) return dbError(error, "Data semester belum bisa disalin.");
  const r = data as { kelas: number; pengampu: number; siswa: number; dilewati: number };
  refresh();
  if (!r.kelas && !r.pengampu && !r.siswa) return ok("Tidak ada yang perlu disalin. Semua kelas dan pengampu sudah ada di semester aktif.");
  return ok(
    `Tersalin: ${r.kelas} kelas, ${r.pengampu} pengampu` +
      (formData.get("with_students") === "1" ? `, ${r.siswa} siswa` : "") +
      "." +
      (r.dilewati ? ` ${r.dilewati} kelas dilewati karena namanya pernah dipakai lalu dihapus.` : ""),
  );
}

export async function promoteClass(fromClassId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const to = uuidOrNull(text(formData, "to_class"));
  const stayClass = uuidOrNull(text(formData, "stay_class"));
  const stay = formData.getAll("stay").filter((v): v is string => typeof v === "string" && UUID.test(v));
  if (stay.length && !stayClass) return fail("Pilih kelas untuk siswa yang tidak naik.", { stay_class: "Wajib bila ada siswa yang tidak naik." });
  // "lulus": kelas akhir, siswa yang naik tidak dipindahkan ke kelas mana pun
  if (!to && text(formData, "to_class") !== "lulus") return fail("Pilih kelas tujuan, atau pilih Lulus untuk kelas akhir.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("promote_class", {
    p_from: fromClassId,
    p_to: to,
    p_stay_class: stayClass,
    p_stay: stay,
  });
  if (error) return dbError(error, "Kenaikan kelas belum bisa dijalankan.");
  const r = data as { naik: number; tinggal: number; dilewati: number; lulus: number };
  refresh();
  return ok(
    [
      r.naik ? `${r.naik} siswa naik kelas` : null,
      r.tinggal ? `${r.tinggal} siswa tidak naik` : null,
      r.lulus ? `${r.lulus} siswa lulus (tidak dipindahkan)` : null,
      r.dilewati ? `${r.dilewati} siswa dilewati karena sudah punya kelas di semester aktif` : null,
    ]
      .filter(Boolean)
      .join(", ") + ".",
  );
}

// -------------------------------------------------------------
// Penugasan ustadz tahfiz (US-21, R-27)
// -------------------------------------------------------------
export async function assignUstadz(classId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const ustadzId = uuidOrNull(text(formData, "ustadz_id"));
  if (!ustadzId) return fail("Pilih guru yang ditugaskan.");
  const supabase = await createClient();
  const { error } = await supabase.from("tahfiz_assignments").insert({ class_id: classId, ustadz_id: ustadzId });
  if (error) {
    if (error.code === "23505") return fail("Guru ini sudah ditugaskan di kelas tersebut.");
    return dbError(error, "Penugasan belum tersimpan.");
  }
  refresh();
  return ok("Ustadz ditugaskan. Semua siswa di kelas ini ikut tercatat.");
}

export async function removeUstadz(classId: string, ustadzId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("tahfiz_assignments").delete().eq("class_id", classId).eq("ustadz_id", ustadzId);
  if (error) return dbError(error, "Penugasan belum bisa dilepas.");
  refresh();
  return ok("Penugasan dilepas. Catatan hafalan yang sudah ada tetap tersimpan.");
}
