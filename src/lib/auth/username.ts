import { AUTH_EMAIL_DOMAIN } from "@/lib/env";

export const USERNAME_PATTERN = /^[a-z0-9._]{3,32}$/;

export function normalizeUsername(raw: string) {
  return raw.trim().toLowerCase();
}

// Supabase Auth membutuhkan email; pengguna sekolah cukup mengingat username.
export function usernameToEmail(username: string) {
  return `${normalizeUsername(username)}@${AUTH_EMAIL_DOMAIN}`;
}
