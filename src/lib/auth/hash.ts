import "server-only";
import bcrypt from "bcryptjs";

// Kata sandi disimpan sebagai hash bcrypt (TR-02, TR-03), cost 10 sama dengan
// hash lama dari Supabase Auth sehingga keduanya bisa diperiksa dengan cara sama.
const COST = 10;

// Hash pengganti untuk username yang tidak ada: pemeriksaan tetap berjalan
// agar lama respons tidak membocorkan username mana yang terdaftar.
const DUMMY_HASH = "$2b$10$4NiQYG70kYwDykabuSMuvOjVXk0lqRNTkN1quhelqKFjcvgyWAp4q";

export function hashPassword(password: string) {
  return bcrypt.hash(password, COST);
}

export async function checkPassword(password: string, hash: string | null | undefined) {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return ok && Boolean(hash);
}
