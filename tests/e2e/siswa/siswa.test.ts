import { test, expect } from "@playwright/test";
import { login, AKUN } from "../helpers/login";

test.describe("Siswa - modul utama", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, AKUN.siswa.username, AKUN.siswa.role);
  });

  const halaman = [
    { path: "/siswa/", judul: "Beranda" },
    { path: "/siswa/tugas", judul: "Tugas" },
    { path: "/siswa/nilai", judul: "Nilai" },
    { path: "/siswa/presensi", judul: "Presensi" },
    { path: "/siswa/mapel", judul: "Mata pelajaran" },
    { path: "/siswa/akun", judul: "Akun" },
  ];

  for (const h of halaman) {
    test(`Siswa bisa buka ${h.judul}`, async ({ page }) => {
      await page.goto(h.path);
      await expect(page.getByRole("heading", { name: h.judul, exact: true })).toBeVisible();
    });
  }
});
