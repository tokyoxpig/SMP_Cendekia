import { unstable_rethrow } from "next/navigation";
import { pgErrorOf } from "@/lib/db/errors";

// Bentuk hasil standar semua Server Action yang dipakai bersama useActionState.
// T = data tambahan untuk tampilan (mis. daftar akun baru), bawaan tidak ada.
export type ActionState<T = never> = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
  // stempel waktu agar pesan sukses yang sama tetap dianggap baru
  at?: number;
} | null;

export function fail(error: string, fieldErrors?: Record<string, string>): ActionState {
  return { error, fieldErrors, at: Date.now() };
}

export function ok(success: string): ActionState {
  return { success, at: Date.now() };
}

export function okWith<T>(success: string, data: T): ActionState<T> {
  return { success, data, at: Date.now() };
}

// Pesan galat dari database (RAISE EXCEPTION) sudah berbahasa Indonesia.
// Galat teknis diganti pesan umum agar tidak membingungkan pengguna.
// Menerima galat supabase-js maupun Prisma. Galat navigasi Next.js (redirect,
// notFound) dilempar ulang agar tidak tertelan blok try/catch pemanggil.
export function dbError(raw: unknown, fallback: string): ActionState {
  unstable_rethrow(raw);
  const error = pgErrorOf(raw);
  if (!error) return fail(fallback);
  if (error.code === "P0001" && error.message) return fail(error.message);
  if (error.code === "23505") return fail("Data yang sama sudah ada.");
  if (error.code === "42501") return fail("Kamu tidak memiliki izin untuk melakukan ini.");
  if (error.code === "23514") return fail("Isian tidak memenuhi aturan. Periksa kembali.");
  return fail(fallback);
}
