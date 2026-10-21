export const USERNAME_PATTERN = /^[a-z0-9._]{3,32}$/;

export function normalizeUsername(raw: string) {
  return raw.trim().toLowerCase();
}
