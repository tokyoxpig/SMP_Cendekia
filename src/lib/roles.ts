export const ROLES = ["admin", "guru", "siswa"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin Sekolah",
  guru: "Guru",
  siswa: "Siswa",
};

export const SUPER_ADMIN_LABEL = "Super Admin";

// Label peran yang ditampilkan; Super Admin tetap ber-peran admin
export function roleLabel(role: Role, isSuperAdmin = false) {
  return role === "admin" && isSuperAdmin ? SUPER_ADMIN_LABEL : ROLE_LABEL[role];
}

// Admin biasa tidak mengganti kata sandinya sendiri: lupa atau ingin ganti,
// Super Admin yang mereset lewat menu Akun Admin
export function canChangeOwnPassword(role: Role, isSuperAdmin = false) {
  return role !== "admin" || isSuperAdmin;
}

export const ADMIN_PASSWORD_NOTE = "Kata sandi akun Admin dikelola Super Admin. Kalau lupa atau ingin menggantinya, minta Super Admin mereset kata sandimu.";

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function homeFor(role: Role) {
  return `/${role}`;
}
