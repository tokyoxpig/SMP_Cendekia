export const ROLES = ["admin", "guru", "siswa", "ortu"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin Sekolah",
  guru: "Guru",
  siswa: "Siswa",
  ortu: "Orang Tua/Wali",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function homeFor(role: Role) {
  return `/${role}`;
}
