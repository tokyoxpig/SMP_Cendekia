import { Page, expect } from "@playwright/test";

const PASSWORD = "cendekia2026";

export async function login(page: Page, username: string, role: "admin" | "guru" | "siswa") {
  await page.goto("/masuk");
  await expect(page.locator("h1")).toHaveText("Masuk");

  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(PASSWORD);

  // Tunggu navigasi setelah submit (login lewat Server Action lalu pindah halaman di klien)
  await Promise.all([
    page.waitForURL(`http://localhost:3000/${role}`, { timeout: 15000 }),
    page.locator('button[type="submit"]').click(),
  ]);

  await expect(page.locator("h1")).toContainText("Beranda");
}

export async function loginGagal(page: Page, username: string, password: string) {
  await page.goto("/masuk");
  await expect(page.locator("h1")).toHaveText("Masuk");

  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL("/masuk");
}

export const AKUN = {
  superadmin: { username: "superadmin", role: "admin" as const },
  admin: { username: "admin", role: "admin" as const },
  guru: { username: "hendra.saputra", role: "guru" as const },
  siswa: { username: "rizki.maulana", role: "siswa" as const },
} as const;
