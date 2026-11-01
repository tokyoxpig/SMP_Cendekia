import { test, expect } from "@playwright/test";
import { login, AKUN } from "../helpers/login";

test.describe("Admin - modul utama", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, AKUN.superadmin.username, AKUN.superadmin.role);
  });

  const halaman = [
    { path: "/admin/", judul: "Beranda" },
    { path: "/admin/pengguna", judul: "Pengguna" },
    { path: "/admin/kelas", judul: "Kelas" },
    { path: "/admin/mapel", judul: "Mata pelajaran" },
    { path: "/admin/semester", judul: "Semester" },
    { path: "/admin/tahfiz", judul: "Tahfiz" },
    { path: "/admin/log", judul: "Log perubahan" },
    { path: "/admin/laporan", judul: "Ringkasan laporan" },
    { path: "/admin/akun-admin", judul: "Akun Admin" },
  ];

  for (const h of halaman) {
    test(`Admin bisa buka ${h.judul}`, async ({ page }) => {
      await page.goto(h.path);
      await expect(page.getByRole("heading", { name: h.judul, exact: true })).toBeVisible();
    });
  }

  test("Admin bisa buka halaman tambah pengguna", async ({ page }) => {
    await page.goto("/admin/pengguna");
    await expect(page.getByRole("link", { name: "Tambah pengguna" })).toBeVisible();
  });

  test("Admin bisa buka halaman impor CSV", async ({ page }) => {
    await page.goto("/admin/pengguna");
    await expect(page.getByRole("link", { name: "Impor CSV" })).toBeVisible();
  });

  test("Admin bisa buka halaman buat semester", async ({ page }) => {
    await page.goto("/admin/semester");
    await expect(page.getByRole("button", { name: "Buat semester" })).toBeVisible();
  });

  test("Admin bisa buka halaman tambah mapel", async ({ page }) => {
    await page.goto("/admin/mapel");
    await expect(page.getByRole("button", { name: "Tambah mapel" })).toBeVisible();
  });
});
