"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { withSystem, withUser } from "@/lib/db";
import { fail, ok, okWith, type ActionState } from "@/lib/action-state";
import { ADMIN_PASSWORD_NOTE, canChangeOwnPassword, homeFor, isRole, type Role } from "@/lib/roles";
import { normalizeUsername } from "@/lib/auth/username";
import { getViewer } from "@/lib/auth/dal";
import { checkPassword, hashPassword } from "@/lib/auth/hash";
import { clientIp } from "@/lib/auth/ip";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";

type LoginRow = {
  user_id: string | null;
  password_hash: string | null;
  role: string | null;
  is_super_admin: boolean;
  is_active: boolean;
  locked_until: string | null;
};

const WRONG = "Username atau kata sandi salah";

// Login (US-01, R-08): pesan gagal selalu sama, 5 kali gagal per username dan IP
// membuat login ditunda 10 menit, login Admin dicatat di log.
// Berhasil: mengembalikan alamat beranda; browser pindah dengan permintaan baru
// yang sudah membawa cookie sesi. redirect() langsung dari sini membuat build
// produksi merender beranda dalam respons yang sama, sebelum cookie baru terbaca,
// sehingga pengguna terlempar kembali ke halaman masuk.
export async function signIn(_prev: ActionState<string>, formData: FormData): Promise<ActionState<string>> {
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return fail("Isi username dan kata sandi terlebih dahulu.");

  const ip = await clientIp();
  const [row] = await withSystem((tx) => tx.$queryRaw<LoginRow[]>`select * from private.login_lookup(${username}, ${ip})`);
  if (row?.locked_until) {
    return fail("Terlalu banyak percobaan gagal. Coba lagi dalam 10 menit.");
  }

  const valid = await checkPassword(password, row?.password_hash);
  if (!valid || !row?.user_id || !isRole(row.role)) {
    const [{ until }] = await withSystem((tx) => tx.$queryRaw<{ until: string | null }[]>`select private.login_failed(${username}, ${ip}) as until`);
    return fail(until ? "Terlalu banyak percobaan gagal. Coba lagi dalam 10 menit." : WRONG);
  }
  if (!row.is_active) return fail("Akun ini sudah dinonaktifkan. Hubungi admin sekolah.");

  await withSystem((tx) => tx.$executeRaw`select private.login_succeeded(${row.user_id}::uuid, ${username}, ${ip})`);
  const role: Role = row.role;
  const token = await signSession({ id: row.user_id, role, isSuperAdmin: row.is_super_admin });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
  return okWith("Berhasil masuk.", homeFor(role));
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/");
}

// Ganti kata sandi sendiri (US-15, R-04): boleh sama dengan yang lama, tidak boleh
// sama dengan username atau NISN. Perangkat lain ikut keluar; perangkat ini tetap masuk.
export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/keluar");
  if (!canChangeOwnPassword(viewer.role, viewer.isSuperAdmin)) return fail(ADMIN_PASSWORD_NOTE);

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next.length < 8) {
    return fail("Kata sandi baru minimal 8 karakter.", { next: "Minimal 8 karakter." });
  }
  if (next !== confirm) {
    return fail("Konfirmasi kata sandi tidak sama.", { confirm: "Ketik ulang kata sandi baru yang sama." });
  }

  const [row] = await withSystem((tx) => tx.$queryRaw<LoginRow[]>`select * from private.login_lookup(${viewer.username}, '-')`);
  if (!(await checkPassword(current, row?.password_hash))) {
    return fail("Kata sandi lama salah.", { current: "Kata sandi lama salah." });
  }

  const [me] = await withUser(viewer.id, (tx) =>
    tx.profiles.findMany({ where: { id: viewer.id }, select: { nomor_induk: true } }),
  );
  const lowered = next.toLowerCase();
  if (lowered === viewer.username || (me?.nomor_induk && lowered === me.nomor_induk.toLowerCase())) {
    return fail("Kata sandi tidak boleh sama dengan username atau NISN.", { next: "Pilih kata sandi lain." });
  }

  const hash = await hashPassword(next);
  const [{ at }] = await withUser(viewer.id, (tx) => tx.$queryRaw<{ at: string }[]>`select private.set_password(${viewer.id}::uuid, ${hash}) as at`);
  // Terbitkan ulang sesi perangkat ini setelah waktu batas sesi lama
  const issuedAt = new Date(Math.max(Date.now(), Date.parse(at)));
  const token = await signSession({ id: viewer.id, role: viewer.role, isSuperAdmin: viewer.isSuperAdmin }, issuedAt);
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
  return ok("Kata sandi berhasil diganti. Perangkat lain yang memakai akun ini perlu masuk ulang.");
}
