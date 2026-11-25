"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, requireRole, requireSuperAdmin, type Viewer } from "@/lib/auth/dal";
import { toDbDate } from "@/lib/db/serialize";
import { pgErrorOf } from "@/lib/db/errors";
import { dbError, fail, ok, okWith, type ActionState } from "@/lib/action-state";
import { USERNAME_PATTERN, normalizeUsername } from "@/lib/auth/username";
import { getActiveSemester } from "@/lib/data/queries";
import { decodeUtf8, parseCsv } from "@/lib/import/csv";
import { buildPreview, checkHeader, type ImportKind, type ImportPreview } from "@/lib/import/rows";
import { pickUsername, usernameBase } from "@/lib/import/username";
import { generatePassword } from "@/lib/auth/password";
import { hashPassword } from "@/lib/auth/hash";
import { normalizeWa } from "@/lib/phone";
import { ADMIN_PASSWORD_NOTE, ROLES, ROLE_LABEL, type Role } from "@/lib/roles";
import { renderAccountListPdf } from "@/lib/pdf/account-list";
import type { AccountList, NewAccount } from "@/lib/account-list";
import { SUBJECT_COLORS } from "@/lib/types";

// Semua aksi di file ini hanya untuk Admin Sekolah (TR-02).
// Penulisan data memakai sesi admin (db()) agar RLS berlaku dan log audit
// mencatat siapa yang mengubah. Kata sandi disimpan sebagai hash lewat
// private.set_password(), yang juga memeriksa hak Admin/Super Admin.

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optional(formData: FormData, key: string) {
  const value = text(formData, key);
  return value === "" ? null : value;
}

// Akun ber-peran admin hanya boleh diubah Super Admin (US-16, R-05).
// RLS juga menolaknya; pemeriksaan ini memberi pesan yang jelas.
const ONLY_SUPER = "Akun Admin hanya bisa dikelola Super Admin.";
async function guardAdminTarget(viewer: Viewer, userId: string) {
  if (viewer.isSuperAdmin || userId === viewer.id) return null;
  const [data] = await db((tx) => tx.profiles.findMany({ where: { id: userId }, select: { role: true } }));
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

type NewUser = z.infer<typeof userSchema> & {
  classId?: string | null;
  guardian?: { nama: string | null; wa: string | null } | null;
};

// NISN disimpan sebagai teks agar nol di depan tidak hilang (R-02)
const NISN_PATTERN = /^\d{3,20}$/;
const NISN_TAKEN = "NISN sudah terdaftar pada siswa lain.";

function duplicateMessage(error: { message?: string } | null, username: string) {
  return error?.message?.includes("profiles_nisn_key") ? NISN_TAKEN : `Username "${username}" sudah dipakai.`;
}

// Profil, hash kata sandi, kelas, dan data wali dibuat dalam satu transaksi:
// bila salah satu gagal, semuanya batal. Hash dibuat di luar transaksi agar
// transaksi tetap singkat.
async function createAccount(input: NewUser): Promise<{ id: string } | { error: string }> {
  const hash = await hashPassword(input.password);
  try {
    const id = await db(async (tx) => {
      const row = await tx.profiles.create({
        data: {
          role: input.role,
          username: input.username,
          full_name: input.full_name,
          nomor_induk: input.nomor_induk,
          gender: input.gender,
          phone: input.phone,
        },
        select: { id: true },
      });
      await tx.$queryRaw`select private.set_password(${row.id}::uuid, ${hash})`;
      if (input.classId) await tx.class_students.createMany({ data: [{ class_id: input.classId, student_id: row.id }] });
      if (input.guardian && (input.guardian.nama || input.guardian.wa)) {
        await tx.student_guardians.createMany({ data: [{ student_id: row.id, nama_wali: input.guardian.nama, wa_wali: input.guardian.wa }] });
      }
      return row.id;
    });
    return { id };
  } catch (e) {
    const error = pgErrorOf(e);
    if (error?.code === "23505") return { error: duplicateMessage(error, input.username) };
    if (error?.code === "P0001" && error.message) return { error: error.message };
    return { error: "Akun belum bisa dibuat. Coba lagi." };
  }
}

// Event aplikasi di log aktivitas (R-28). Rincian tidak pernah memuat kata sandi.
async function logEvent(entity: string, record: string | null, data: Record<string, unknown>) {
  await db((tx) => tx.$executeRaw`select public.log_event(${entity}, ${record}, ${JSON.stringify(data)}::jsonb)`);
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
    await logEvent("daftar_akun", accounts.length === 1 ? accounts[0].id : null, {
      sumber,
      jumlah: accounts.length,
      username: accounts.slice(0, 20).map((a) => a.username).join(", "),
    });
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  return { accounts, gagal, catatan, pdf, pdfName: `daftar-akun-${stamp}.pdf` };
}

// Username yang sudah dipakai (US-03): dipakai untuk memilih username otomatis
async function takenUsernames(bases: string[]) {
  if (!bases.length) return new Set<string>();
  const rows = await db((tx) =>
    tx.profiles.findMany({ where: { OR: bases.map((b) => ({ username: { startsWith: b } })) }, select: { username: true } }),
  );
  return new Set(rows.map((r) => r.username));
}

// Satu akun dari formulir (US-03). Username mengikuti aturan yang sama dengan
// impor CSV; kata sandi awal dibuat acak oleh server dan hanya tampil sekali (R-03).
// Akun Admin dibuat Super Admin lewat menu Akun Admin dengan username pilihan sendiri.
export async function createUser(_prev: ActionState<AccountList>, formData: FormData): Promise<ActionState<AccountList>> {
  await requireRole("admin");
  const role = text(formData, "role");
  if (role !== "siswa" && role !== "guru") return fail("Pilih peran Siswa atau Guru.");
  const fullName = text(formData, "full_name").replace(/\s+/g, " ");
  const nomor = optional(formData, "nomor_induk");
  if (role === "siswa" && nomor && !NISN_PATTERN.test(nomor)) return fail("NISN hanya boleh berisi angka.", { nomor_induk: "Hanya angka." });

  let guardian: NewUser["guardian"] = null;
  if (role === "siswa") {
    const wa = normalizeWa(text(formData, "wa_wali"));
    if ("error" in wa) return fail(wa.error, { wa_wali: wa.error });
    guardian = { nama: optional(formData, "nama_wali"), wa: wa.value };
  }

  const base = role === "siswa" && nomor ? nomor : usernameBase(fullName);
  const username = pickUsername(base, await takenUsernames([base]));
  if (role === "siswa" && nomor && username !== nomor) return fail(`Username ${nomor} sudah dipakai akun lain.`);

  const password = generatePassword();
  const parsed = userSchema.safeParse({
    role,
    full_name: fullName,
    username,
    password,
    nomor_induk: nomor,
    gender: optional(formData, "gender"),
    phone: role === "guru" ? optional(formData, "phone") : null,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Periksa kembali isian.");

  const classId = role === "siswa" ? uuidOrNull(text(formData, "class_id")) : null;
  const result = await createAccount({ ...parsed.data, classId, guardian });
  if ("error" in result) return fail(result.error, result.error === NISN_TAKEN ? { nomor_induk: result.error } : undefined);

  let keterangan = ROLE_LABEL[parsed.data.role];
  if (classId) {
    const [kelas] = await db((tx) => tx.classes.findMany({ where: { id: classId }, select: { nama: true } }));
    if (kelas) keterangan = `Kelas ${kelas.nama}`;
  }
  refresh();
  const account = { id: result.id, nama: parsed.data.full_name, username, kataSandi: password, keterangan };
  return okWith(`Akun "${username}" dibuat.`, await accountList([account], `Akun ${parsed.data.full_name}`, "formulir"));
}

export async function updateProfile(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireRole("admin");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  const fullName = text(formData, "full_name");
  if (!fullName) return fail("Nama wajib diisi.");
  const gender = optional(formData, "gender");
  const nomor = optional(formData, "nomor_induk");
  const [target] = await db((tx) => tx.profiles.findMany({ where: { id: userId }, select: { role: true } }));
  if (target?.role === "siswa" && nomor && !NISN_PATTERN.test(nomor)) return fail("NISN hanya boleh berisi angka.", { nomor_induk: "Hanya angka." });
  try {
    await db((tx) =>
      tx.profiles.updateMany({
        where: { id: userId },
        data: {
          full_name: fullName,
          nomor_induk: nomor,
          gender: gender === "L" || gender === "P" ? gender : null,
          phone: optional(formData, "phone"),
        },
      }),
    );
  } catch (error) {
    // R-02: NISN unik; NISN kosong tetap boleh
    if (pgErrorOf(error)?.message?.includes("profiles_nisn_key")) return fail(NISN_TAKEN, { nomor_induk: NISN_TAKEN });
    return dbError(error, "Perubahan belum tersimpan.");
  }
  refresh();
  return ok("Data pengguna tersimpan.");
}

export async function setUserActive(userId: string, active: boolean, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  if (userId === viewer.id && !active) return fail("Kamu tidak bisa menonaktifkan akunmu sendiri.");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  // Sesi yang sedang berjalan ikut ditolak pada permintaan berikutnya (dal.ts)
  try {
    await db((tx) => tx.profiles.updateMany({ where: { id: userId }, data: { is_active: active } }));
  } catch (error) {
    return dbError(error, "Status akun belum bisa diubah.");
  }
  refresh();
  return ok(active ? "Akun diaktifkan kembali." : "Akun dinonaktifkan. Pengguna tidak bisa masuk lagi.");
}

// Tiga tingkat penghapusan (US-17, R-07): nonaktif, hapus sementara (pindah ke
// daftar Terhapus, bisa dipulihkan), dan hapus permanen untuk akun tanpa data akademik.
export async function softDeleteUser(userId: string, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  if (userId === viewer.id) return fail("Kamu tidak bisa menghapus akunmu sendiri.");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  try {
    await db((tx) => tx.profiles.updateMany({ where: { id: userId }, data: { is_active: false, deleted_at: new Date() } }));
  } catch (error) {
    return dbError(error, "Pengguna belum bisa dihapus.");
  }
  redirect("/admin/pengguna?dihapus=1");
}

// Pulihkan dari daftar Terhapus: akun kembali aktif dengan data seperti semula
export async function restoreUser(userId: string, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  try {
    const { count } = await db((tx) =>
      tx.profiles.updateMany({ where: { id: userId, deleted_at: { not: null } }, data: { deleted_at: null, is_active: true } }),
    );
    if (!count) return fail("Akun tidak ditemukan di daftar Terhapus.");
  } catch (error) {
    if (pgErrorOf(error)?.message?.includes("profiles_nisn_key")) return fail("NISN akun ini sudah dipakai siswa lain. Ubah NISN siswa itu dulu.");
    return dbError(error, "Akun belum bisa dipulihkan.");
  }
  // Baris hilang dari daftar Terhapus, jadi pesannya dibawa lewat alamat
  redirect("/admin/pengguna?status=terhapus&info=pulih");
}

// Hapus permanen: database menolak bila akun sudah punya data akademik
export async function hardDeleteUser(userId: string, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  const denied = await guardAdminTarget(viewer, userId);
  if (denied) return denied;
  try {
    await db((tx) => tx.$executeRaw`select public.hard_delete_user(${userId}::uuid)`);
  } catch (error) {
    return dbError(error, "Akun belum bisa dihapus permanen.");
  }
  redirect("/admin/pengguna?status=terhapus&info=permanen");
}

// Reset kata sandi guru/siswa oleh Admin (R-05): sandi acak, tampil sekali, tercatat di log.
// Akun Admin hanya direset Super Admin lewat menu Akun Admin.
export async function resetPassword(userId: string, _prev: ActionState): Promise<ActionState> {
  const viewer = await requireRole("admin");
  if (userId === viewer.id) return fail(viewer.isSuperAdmin ? "Ganti kata sandimu sendiri lewat menu Akun." : ADMIN_PASSWORD_NOTE);
  const [target] = await db((tx) => tx.profiles.findMany({ where: { id: userId }, select: { role: true, username: true } }));
  if (!target) return fail("Pengguna tidak ditemukan.");
  if (target.role === "admin") return fail(viewer.isSuperAdmin ? "Reset kata sandi Admin lewat menu Akun Admin." : ONLY_SUPER);
  const password = generatePassword();
  const hash = await hashPassword(password);
  try {
    // Reset dan catatannya satu transaksi; log tanpa kata sandi (R-28)
    await db(async (tx) => {
      await tx.$queryRaw`select private.set_password(${userId}::uuid, ${hash})`;
      await tx.$executeRaw`select public.log_event('akun', ${userId}, ${JSON.stringify({ aksi: "reset kata sandi", username: target.username })}::jsonb)`;
    });
  } catch (error) {
    return dbError(error, "Kata sandi belum bisa direset.");
  }
  return ok(`Kata sandi baru untuk "${target.username}": ${password}. Catat sekarang; kata sandi ini tidak bisa dilihat lagi.`);
}

export async function setStudentClass(studentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const classId = optional(formData, "class_id");
  const [semester] = await db((tx) => tx.semesters.findMany({ where: { is_active: true }, select: { id: true } }));
  if (!semester) return fail("Belum ada semester aktif.");
  try {
    await db(async (tx) => {
      await tx.class_students.deleteMany({ where: { student_id: studentId, classes: { semester_id: semester.id } } });
      if (classId) await tx.class_students.createMany({ data: [{ class_id: classId, student_id: studentId }] });
    });
  } catch (error) {
    return dbError(error, "Kelas belum bisa disimpan.");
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
  try {
    await db((tx) =>
      tx.student_guardians.upsert({
        where: { student_id: studentId },
        create: { student_id: studentId, nama_wali: nama, wa_wali: wa.value },
        update: { nama_wali: nama, wa_wali: wa.value },
      }),
    );
  } catch (error) {
    return dbError(error, "Data wali belum tersimpan.");
  }
  refresh();
  return ok("Data wali tersimpan.");
}

// -------------------------------------------------------------
// Akun Admin, khusus Super Admin (US-16, R-05, R-06)
// Kata sandi dibuat acak dan hanya tampil sekali di pesan ini;
// yang disimpan hanya hash-nya.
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
  const [target] = await db((tx) => tx.profiles.findMany({ where: { id: userId }, select: { role: true, username: true } }));
  if (target?.role !== "admin") return fail("Akun Admin tidak ditemukan.");
  const password = generatePassword();
  const hash = await hashPassword(password);
  try {
    // Dicatat tanpa kata sandinya (R-28)
    await db(async (tx) => {
      await tx.$queryRaw`select private.set_password(${userId}::uuid, ${hash})`;
      await tx.$executeRaw`select public.log_event('akun_admin', ${userId}, ${JSON.stringify({ aksi: "reset kata sandi", username: target.username })}::jsonb)`;
    });
  } catch (error) {
    return dbError(error, "Kata sandi belum bisa direset.");
  }
  return ok(`Kata sandi baru untuk "${target.username}": ${password}. Catat sekarang; kata sandi ini tidak bisa dilihat lagi.`);
}

// Impor akun dari CSV (US-03, TR-15), dua langkah:
//  1. Pratinjau: berkas diperiksa, tiap baris ditandai valid atau bermasalah
//  2. Konfirmasi: berkas yang sama diperiksa ulang di server, lalu baris valid
//     dibuat satu per satu. Baris yang gagal dilaporkan, baris lain tetap dibuat.
// Kata sandi awal selalu dibuat acak dan hanya tercetak di PDF daftar akun (R-03).

const MAX_CSV_BYTES = 1024 * 1024;

type ImportSource = { kind: ImportKind; source: string };

async function readImport(formData: FormData): Promise<ImportSource | { error: string }> {
  const kind = text(formData, "kind");
  if (kind !== "siswa" && kind !== "guru") return { error: "Pilih jenis impor: siswa atau guru." };
  const pasted = text(formData, "source");
  if (pasted) return { kind, source: pasted };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih berkas CSV terlebih dahulu." };
  if (!/\.csv$/i.test(file.name)) return { error: "Hanya berkas .csv yang diterima. Di Excel pilih Simpan Sebagai > CSV UTF-8." };
  if (file.size > MAX_CSV_BYTES) return { error: "Berkas CSV maksimal 1 MB." };
  const source = decodeUtf8(new Uint8Array(await file.arrayBuffer()));
  if (source === null) {
    return { error: "Berkas bukan UTF-8. Di Excel pilih Simpan Sebagai > CSV UTF-8 (Comma delimited), lalu unggah lagi." };
  }
  return { kind, source };
}

async function previewOf({ kind, source }: ImportSource): Promise<ImportPreview | { error: string }> {
  const table = parseCsv(source);
  const headerError = checkHeader(table, kind);
  if (headerError) return { error: headerError };

  const semester = await getActiveSemester();
  const nisns = kind === "siswa" ? table.rows.map((r) => r.cells[table.header.indexOf("nisn")]?.trim()).filter(Boolean) : [];
  const [classes, nisnRows] = await db((tx) =>
    Promise.all([
      semester ? tx.classes.findMany({ where: { semester_id: semester.id, deleted_at: null }, select: { id: true, nama: true } }) : [],
      tx.profiles.findMany({ where: { role: "siswa", nomor_induk: { in: nisns } }, select: { nomor_induk: true, username: true } }),
    ]),
  );
  // Username yang mungkin bentrok: NISN di berkas dan dasar nama tiap baris
  const bases = new Set<string>(nisns);
  const nameCol = table.header.indexOf("nama");
  for (const r of table.rows) bases.add(usernameBase(r.cells[nameCol] ?? ""));
  const usernames = await takenUsernames([...bases]);

  return buildPreview(table, kind, {
    classByName: new Map(classes.map((c) => [c.nama.toUpperCase(), c.id])),
    nisnTaken: new Map(nisnRows.map((r) => [r.nomor_induk!, r.username])),
    usernames,
  });
}

export type ImportPreviewState = ImportPreview & { source: string };

export async function previewImport(_prev: ActionState<ImportPreviewState>, formData: FormData): Promise<ActionState<ImportPreviewState>> {
  await requireRole("admin");
  const input = await readImport(formData);
  if ("error" in input) return fail(input.error);
  const preview = await previewOf(input);
  if ("error" in preview) return fail(preview.error);
  const message = preview.invalid
    ? `${preview.valid} baris siap dibuat, ${preview.invalid} baris bermasalah. Baris bermasalah tidak ikut dibuat.`
    : `Semua ${preview.valid} baris siap dibuat.`;
  return okWith(message, { ...preview, source: input.source });
}

export async function confirmImport(_prev: ActionState<AccountList>, formData: FormData): Promise<ActionState<AccountList>> {
  await requireRole("admin");
  const input = await readImport(formData);
  if ("error" in input) return fail(input.error);
  const preview = await previewOf(input);
  if ("error" in preview) return fail(preview.error);
  const label = input.kind === "siswa" ? "siswa" : "guru";

  const gagal = preview.rows.filter((r) => r.errors.length).map((r) => `Baris ${r.line}: ${r.errors.join("; ")}`);
  const accounts: NewAccount[] = [];
  const classNames = new Map(preview.rows.filter((r) => r.classId).map((r) => [r.classId!, r.kelas!]));
  for (const row of preview.rows) {
    if (row.errors.length || !row.username) continue;
    const password = generatePassword();
    const result = await createAccount({
      role: input.kind,
      full_name: row.nama,
      username: row.username,
      password,
      nomor_induk: row.nomor,
      gender: row.gender,
      phone: null,
      classId: row.classId,
      guardian: input.kind === "siswa" ? { nama: row.namaWali, wa: row.waWali } : null,
    });
    if ("error" in result) {
      gagal.push(`Baris ${row.line}: ${result.error}`);
      continue;
    }
    const keterangan = input.kind === "guru" ? "Guru" : row.classId ? `Kelas ${classNames.get(row.classId)}` : "Tanpa kelas";
    accounts.push({ id: result.id, nama: row.nama, username: row.username, kataSandi: password, keterangan });
  }

  refresh();
  const data = await accountList(accounts, `Impor CSV, ${accounts.length} ${label}`, `impor CSV ${label}`, gagal, preview.notes);
  if (!accounts.length) return { error: `Tidak ada ${label} yang berhasil dibuat.`, data, at: Date.now() };
  return okWith(`${accounts.length} akun ${label} berhasil dibuat${gagal.length ? `, ${gagal.length} baris gagal` : ""}.`, data);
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
  const startsOn = optional(formData, "starts_on");
  const endsOn = optional(formData, "ends_on");
  if (startsOn && endsOn && startsOn > endsOn) return fail("Tanggal selesai harus sesudah tanggal mulai.");
  try {
    await db((tx) =>
      tx.semesters.createMany({
        data: [{ tahun_ajaran: tahun, periode, starts_on: startsOn ? toDbDate(startsOn) : null, ends_on: endsOn ? toDbDate(endsOn) : null }],
      }),
    );
  } catch (error) {
    return dbError(error, "Semester belum bisa dibuat.");
  }
  refresh();
  return ok(`Semester ${periode} ${tahun} dibuat. Aktifkan bila sudah siap dipakai.`);
}

export async function activateSemester(semesterId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  try {
    await db((tx) => tx.$executeRaw`select public.activate_semester(${semesterId}::uuid)`);
  } catch (error) {
    return dbError(error, "Semester belum bisa diaktifkan.");
  }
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
  const { kode } = parsed.data;
  // Kode mapel unik, termasuk mapel yang sudah dihapus
  const [same] = await db((tx) => tx.subjects.findMany({ where: { kode, ...(subjectId ? { id: { not: subjectId } } : {}) }, select: { id: true, nama: true, deleted_at: true } }));
  if (same && !same.deleted_at) return fail(`Kode ${kode} sudah dipakai mata pelajaran ${same.nama}.`, { kode: "Kode sudah dipakai." });
  if (same && subjectId) return fail(`Kode ${kode} pernah dipakai mata pelajaran yang sudah dihapus. Pakai kode lain.`, { kode: "Kode sudah pernah dipakai." });
  try {
    if (same) {
      // Kode milik mapel yang pernah dihapus: mapel itu dipulihkan dengan nama dan warna baru
      await db((tx) => tx.subjects.updateMany({ where: { id: same.id }, data: { ...parsed.data, deleted_at: null } }));
      refresh();
      return ok(`Mata pelajaran ${parsed.data.nama} ditambahkan. Kode ${kode} pernah dipakai lalu dihapus, jadi data lamanya ikut dipulihkan.`);
    }
    await db((tx) =>
      subjectId ? tx.subjects.updateMany({ where: { id: subjectId }, data: parsed.data }) : tx.subjects.createMany({ data: [parsed.data] }),
    );
  } catch (error) {
    if (pgErrorOf(error)?.code === "23505") return fail(`Kode ${kode} sudah dipakai mata pelajaran lain.`, { kode: "Kode sudah dipakai." });
    return dbError(error, "Mata pelajaran belum tersimpan.");
  }
  refresh();
  return ok(subjectId ? "Mata pelajaran diperbarui." : `Mata pelajaran ${parsed.data.nama} ditambahkan.`);
}

export async function deleteSubject(subjectId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  try {
    await db((tx) => tx.subjects.updateMany({ where: { id: subjectId }, data: { deleted_at: new Date() } }));
  } catch (error) {
    return dbError(error, "Mata pelajaran belum bisa dihapus.");
  }
  refresh();
  return ok("Mata pelajaran dihapus dari daftar.");
}

// -------------------------------------------------------------
// Kelas
// -------------------------------------------------------------
export async function saveClass(classId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  // Nama rombel bebas (mis. "VII Al-Khawarizmi"); tingkat disimpan terpisah.
  const nama = text(formData, "nama").replace(/\s+/g, " ").trim();
  const tingkat = Number(text(formData, "tingkat"));
  if (!nama) return fail("Isi nama kelas.", { nama: "Wajib diisi." });
  if (nama.length > 40) return fail("Nama kelas paling panjang 40 karakter.", { nama: "Maksimal 40 karakter." });
  if (![7, 8, 9].includes(tingkat)) return fail("Pilih tingkat kelas.");
  const values = { nama, tingkat, wali_kelas_id: uuidOrNull(text(formData, "wali_kelas_id")) };
  const taken = `Kelas ${nama} sudah ada di semester ini.`;
  if (classId) {
    try {
      await db((tx) => tx.classes.updateMany({ where: { id: classId }, data: values }));
    } catch (error) {
      if (pgErrorOf(error)?.code === "23505") return fail(taken, { nama: "Nama sudah dipakai." });
      return dbError(error, "Kelas belum tersimpan.");
    }
    refresh();
    return ok("Data kelas diperbarui.");
  }
  const [semester] = await db((tx) => tx.semesters.findMany({ where: { is_active: true }, select: { id: true } }));
  if (!semester) return fail("Aktifkan semester terlebih dahulu di menu Semester.");
  try {
    await db(async (tx) => {
      // Nama kelas yang pernah dihapus di semester ini boleh dipakai lagi: kelas lama diberi
      // akhiran agar namanya bebas (riwayatnya tetap tersimpan dan tercatat di log)
      const old = await tx.classes.findMany({ where: { semester_id: semester.id, nama, deleted_at: { not: null } }, select: { id: true } });
      for (const o of old) await tx.classes.updateMany({ where: { id: o.id }, data: { nama: `${nama} (dihapus ${o.id.slice(0, 8)})` } });
      await tx.classes.createMany({ data: [{ ...values, semester_id: semester.id }] });
    });
  } catch (error) {
    if (pgErrorOf(error)?.code === "23505") return fail(taken, { nama: "Nama sudah dipakai." });
    return dbError(error, "Kelas belum bisa dibuat.");
  }
  // Tetap di halaman Kelas: admin ditanya apakah mau menambah kelas lagi
  refresh();
  return ok(`Kelas ${nama} ditambahkan.`);
}

export async function deleteClass(classId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  try {
    await db((tx) => tx.classes.updateMany({ where: { id: classId }, data: { deleted_at: new Date() } }));
  } catch (error) {
    return dbError(error, "Kelas belum bisa dihapus.");
  }
  redirect("/admin/kelas");
}

export async function addStudentsToClass(classId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const ids = formData.getAll("student_id").map(String).filter((v) => UUID.test(v));
  if (ids.length === 0) return fail("Pilih minimal satu siswa.");
  try {
    await db(async (tx) => {
      // Siswa dari kelas yang sudah dihapus di semester yang sama dilepas dulu dari kelas lamanya
      const [kelas] = await tx.classes.findMany({ where: { id: classId }, select: { semester_id: true } });
      if (kelas) {
        await tx.class_students.deleteMany({
          where: { student_id: { in: ids }, classes: { semester_id: kelas.semester_id, deleted_at: { not: null } } },
        });
      }
      await tx.class_students.createMany({ data: ids.map((id) => ({ class_id: classId, student_id: id })) });
    });
  } catch (error) {
    return dbError(error, "Siswa belum bisa ditambahkan.");
  }
  refresh();
  return ok(`${ids.length} siswa ditambahkan ke kelas.`);
}

export async function removeStudentFromClass(classId: string, studentId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  try {
    await db((tx) => tx.class_students.deleteMany({ where: { class_id: classId, student_id: studentId } }));
  } catch (error) {
    return dbError(error, "Siswa belum bisa dikeluarkan.");
  }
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
  if (assignmentId) {
    try {
      await db((tx) => tx.teaching_assignments.updateMany({ where: { id: assignmentId }, data: { teacher_id: teacherId } }));
    } catch (error) {
      return dbError(error, "Perubahan belum tersimpan.");
    }
    refresh();
    return ok("Pengampu diperbarui.");
  }
  const subjectId = text(formData, "subject_id");
  if (!subjectId) return fail("Pilih mata pelajaran.");

  // Sekaligus untuk semua kelas di satu tingkat (mis. semua kelas VIII)
  if (text(formData, "target") === "tingkat") {
    const tingkat = Number(text(formData, "tingkat"));
    if (![7, 8, 9].includes(tingkat)) return fail("Pilih tingkat kelas.");
    const [semester] = await db((tx) => tx.semesters.findMany({ where: { is_active: true }, select: { id: true } }));
    if (!semester) return fail("Aktifkan semester terlebih dahulu.");
    const [classes, existing] = await db(async (tx) => {
      const classes = await tx.classes.findMany({ where: { semester_id: semester.id, tingkat, deleted_at: null }, select: { id: true, nama: true } });
      const existing = await tx.teaching_assignments.findMany({
        where: { subject_id: subjectId, deleted_at: null, class_id: { in: classes.map((c) => c.id) } },
        select: { class_id: true },
      });
      return [classes, existing] as const;
    });
    if (!classes.length) return fail("Belum ada kelas di tingkat ini.");
    // Satu ruang mapel satu guru: yang sudah punya pengampu diganti, bukan ditambah (US-04)
    const taken = new Set(existing.map((e) => e.class_id));
    const targets = classes.filter((c) => !taken.has(c.id));
    try {
      await db(async (tx) => {
        if (targets.length) {
          await tx.teaching_assignments.createMany({ data: targets.map((c) => ({ class_id: c.id, subject_id: subjectId, teacher_id: teacherId })) });
        }
        if (taken.size) {
          await tx.teaching_assignments.updateMany({
            where: { subject_id: subjectId, deleted_at: null, class_id: { in: [...taken] }, teacher_id: { not: teacherId } },
            data: { teacher_id: teacherId },
          });
        }
      });
    } catch (error) {
      return dbError(error, "Pengampu belum bisa disimpan.");
    }
    refresh();
    return ok(
      `Pengampu ditetapkan di ${classes.length} kelas.` + (taken.size ? ` ${taken.size} kelas yang sudah punya pengampu kini diganti gurunya.` : ""),
    );
  }

  const classId = text(formData, "class_id");
  if (!classId) return fail("Pilih kelas.");
  // Ruang mapel yang sudah punya guru: gurunya diganti dan pergantian tercatat di log (US-04)
  let replaced = false;
  try {
    replaced = await db(async (tx) => {
      const { count } = await tx.teaching_assignments.updateMany({
        where: { class_id: classId, subject_id: subjectId, deleted_at: null },
        data: { teacher_id: teacherId },
      });
      if (!count) await tx.teaching_assignments.createMany({ data: [{ class_id: classId, subject_id: subjectId, teacher_id: teacherId }] });
      return count > 0;
    });
  } catch (error) {
    return dbError(error, "Pengampu belum bisa disimpan.");
  }
  refresh();
  return ok(replaced ? "Guru pengampu diganti. Guru lama tidak lagi melihat kelas ini." : "Guru pengampu ditetapkan.");
}

// Salin semua mata pelajaran + pengampu satu kelas ke kelas lain yang setingkat.
// Mata pelajaran yang sudah ada di kelas tujuan dilewati (tidak ditimpa).
export async function duplicateAssignments(fromClassId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const [from] = await db((tx) => tx.classes.findMany({ where: { id: fromClassId }, select: { id: true, nama: true, tingkat: true, semester_id: true } }));
  if (!from) return fail("Kelas tidak ditemukan.");
  const [source, siblings] = await db((tx) =>
    Promise.all([
      tx.teaching_assignments.findMany({ where: { class_id: fromClassId, deleted_at: null }, select: { subject_id: true, teacher_id: true } }),
      tx.classes.findMany({ where: { semester_id: from.semester_id, tingkat: from.tingkat, id: { not: fromClassId }, deleted_at: null }, select: { id: true } }),
    ]),
  );
  if (!source.length) return fail(`Kelas ${from.nama} belum punya mata pelajaran untuk disalin.`);
  if (!siblings.length) return fail("Belum ada kelas lain di tingkat yang sama.");
  const existing = await db((tx) =>
    tx.teaching_assignments.findMany({ where: { deleted_at: null, class_id: { in: siblings.map((c) => c.id) } }, select: { class_id: true, subject_id: true } }),
  );
  const taken = new Set(existing.map((e) => `${e.class_id}:${e.subject_id}`));
  const rows = siblings.flatMap((c) =>
    source.filter((s) => !taken.has(`${c.id}:${s.subject_id}`)).map((s) => ({ class_id: c.id, ...s })),
  );
  if (!rows.length) return ok("Semua kelas setingkat sudah punya mata pelajaran yang sama. Tidak ada yang disalin.");
  try {
    await db((tx) => tx.teaching_assignments.createMany({ data: rows }));
  } catch (error) {
    return dbError(error, "Pengampu belum bisa disalin.");
  }
  refresh();
  return ok(`${rows.length} pengampu disalin ke ${siblings.length} kelas setingkat.`);
}

export async function deleteAssignment(assignmentId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  try {
    await db((tx) => tx.teaching_assignments.updateMany({ where: { id: assignmentId }, data: { deleted_at: new Date() } }));
  } catch (error) {
    return dbError(error, "Pengampu belum bisa dihapus.");
  }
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
  type CopyResult = { kelas: number; pengampu: number; siswa: number; dilewati: number };
  let r: CopyResult;
  try {
    const [row] = await db((tx) =>
      tx.$queryRaw<{ r: CopyResult }[]>`select public.copy_semester_setup(${from}::uuid, ${formData.get("with_students") === "1"}) as r`,
    );
    r = row.r;
  } catch (error) {
    return dbError(error, "Data semester belum bisa disalin.");
  }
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
  type PromoteResult = { naik: number; tinggal: number; dilewati: number; lulus: number };
  let r: PromoteResult;
  try {
    const [row] = await db((tx) =>
      tx.$queryRaw<{ r: PromoteResult }[]>`select public.promote_class(${fromClassId}::uuid, ${to}::uuid, ${stayClass}::uuid, ${stay}::uuid[]) as r`,
    );
    r = row.r;
  } catch (error) {
    return dbError(error, "Kenaikan kelas belum bisa dijalankan.");
  }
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

// Siswa kelas akhir yang lulus (US-17): akun dinonaktifkan sekaligus. Siswa yang
// sudah punya kelas di semester aktif (mis. tidak naik) tidak ikut dinonaktifkan.
export async function deactivateGraduates(classId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  const semester = await getActiveSemester();
  if (!semester) return fail("Belum ada semester aktif.");
  let count = 0;
  try {
    ({ count } = await db((tx) =>
      tx.profiles.updateMany({
        where: {
          role: "siswa",
          is_active: true,
          deleted_at: null,
          class_students: { some: { class_id: classId } },
          NOT: { class_students: { some: { classes: { semester_id: semester.id } } } },
        },
        data: { is_active: false },
      }),
    ));
  } catch (error) {
    return dbError(error, "Akun siswa belum bisa dinonaktifkan.");
  }
  refresh();
  return ok(count ? `${count} akun siswa lulus dinonaktifkan. Riwayat nilainya tetap tersimpan.` : "Tidak ada akun siswa lulus yang masih aktif.");
}

// -------------------------------------------------------------
// Penugasan ustadz tahfiz (US-21, R-27)
// -------------------------------------------------------------
export async function assignUstadz(classId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const ustadzId = uuidOrNull(text(formData, "ustadz_id"));
  if (!ustadzId) return fail("Pilih guru yang ditugaskan.");
  try {
    await db((tx) => tx.tahfiz_assignments.createMany({ data: [{ class_id: classId, ustadz_id: ustadzId }] }));
  } catch (error) {
    if (pgErrorOf(error)?.code === "23505") return fail("Guru ini sudah ditugaskan di kelas tersebut.");
    return dbError(error, "Penugasan belum tersimpan.");
  }
  refresh();
  return ok("Ustadz ditugaskan. Semua siswa di kelas ini ikut tercatat.");
}

export async function removeUstadz(classId: string, ustadzId: string, _prev: ActionState): Promise<ActionState> {
  await requireRole("admin");
  try {
    await db((tx) => tx.tahfiz_assignments.deleteMany({ where: { class_id: classId, ustadz_id: ustadzId } }));
  } catch (error) {
    return dbError(error, "Penugasan belum bisa dilepas.");
  }
  refresh();
  return ok("Penugasan dilepas. Catatan hafalan yang sudah ada tetap tersimpan.");
}
