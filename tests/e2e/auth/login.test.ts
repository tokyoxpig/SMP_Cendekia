import { test, expect } from "@playwright/test";
import { login, loginGagal, AKUN } from "../helpers/login";

test.describe("Auth - login", () => {
  test("Super Admin login berhasil", async ({ page }) => {
    await login(page, AKUN.superadmin.username, AKUN.superadmin.role);
    await expect(page.locator("h1")).toContainText("Beranda");
  });

  test("Admin login berhasil", async ({ page }) => {
    await login(page, AKUN.admin.username, AKUN.admin.role);
    await expect(page.locator("h1")).toContainText("Beranda");
  });

  test("Guru login berhasil", async ({ page }) => {
    await login(page, AKUN.guru.username, AKUN.guru.role);
    await expect(page.locator("h1")).toContainText("Beranda");
  });

  test("Siswa login berhasil", async ({ page }) => {
    await login(page, AKUN.siswa.username, AKUN.siswa.role);
    await expect(page.locator("h1")).toContainText("Beranda");
  });

  test("Login gagal dengan kata sandi salah", async ({ page }) => {
    await loginGagal(page, AKUN.guru.username, "salah123");
    await expect(page.locator("text=Username atau kata sandi salah")).toBeVisible();
  });

  test("Logout berhasil", async ({ page }) => {
    await login(page, AKUN.guru.username, AKUN.guru.role);
    await page.goto("/keluar");
    await expect(page).toHaveURL("/masuk");
  });
});
