import { test, expect } from "@playwright/test";
import { login, AKUN } from "./helpers/login";

// Ambang batas waktu load halaman (ms) yang dianggap lolos
const AMBANG_LOAD_HALAMAN = 8000;
const AMBANG_RESPON_AKSI = 10000;

test.describe("Performa - waktu load halaman utama per role", () => {
  test("Guru: waktu load beranda", async ({ page }) => {
    const start = Date.now();
    await login(page, AKUN.guru.username, AKUN.guru.role);
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Guru beranda: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });

  test("Admin: waktu load beranda", async ({ page }) => {
    const start = Date.now();
    await login(page, AKUN.admin.username, AKUN.admin.role);
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Admin beranda: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });

  test("Siswa: waktu load beranda", async ({ page }) => {
    const start = Date.now();
    await login(page, AKUN.siswa.username, AKUN.siswa.role);
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Siswa beranda: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });

  test("Admin: waktu load daftar pengguna", async ({ page }) => {
    await login(page, AKUN.admin.username, AKUN.admin.role);
    const start = Date.now();
    await page.goto("/admin/pengguna");
    await expect(page.getByRole("heading", { name: "Pengguna", exact: true })).toBeVisible();
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Admin daftar pengguna: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });

  test("Guru: waktu load daftar kelas", async ({ page }) => {
    await login(page, AKUN.guru.username, AKUN.guru.role);
    const start = Date.now();
    await page.goto("/guru/kelas");
    await expect(page.getByRole("heading", { name: "Kelas saya", exact: true })).toBeVisible();
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Guru daftar kelas: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });

  test("Siswa: waktu load daftar tugas", async ({ page }) => {
    await login(page, AKUN.siswa.username, AKUN.siswa.role);
    const start = Date.now();
    await page.goto("/siswa/tugas");
    await expect(page.getByRole("heading", { name: "Tugas", exact: true })).toBeVisible();
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Siswa daftar tugas: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });
});

test.describe("Performa - waktu respons aksi utama", () => {
  test("Guru: waktu simpan materi (tanpa lampiran)", async ({ page }) => {
    await login(page, AKUN.guru.username, AKUN.guru.role);

    // Ambil taId dari kelas pertama
    await page.goto("/guru/kelas");
    const firstCard = page.locator('a[href*="/guru/kelas/"][href*="/minggu"]').first();
    await expect(firstCard).toBeVisible();
    const href = await firstCard.getAttribute("href");
    const taId = href!.split("/")[3];

    await page.goto(`/guru/kelas/${taId}/materi/baru`);
    await expect(page.getByRole("heading", { name: "Materi baru" })).toBeVisible();

    await page.locator('input[name="title"]').fill("Materi Performa Tes");

    const start = Date.now();
    await page.getByRole("button", { name: "Simpan materi" }).click();

    // Tunggu redirect atau tetap di halaman
    await page.waitForURL(
      (url) =>
        url.pathname === `/guru/kelas/${taId}/materi` ||
        url.pathname === `/guru/kelas/${taId}/materi/baru`,
      { timeout: 30000 },
    );
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Guru simpan materi: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_RESPON_AKSI);
  });

  test("Admin: waktu buat semester", async ({ page }) => {
    await login(page, AKUN.admin.username, AKUN.admin.role);
    await page.goto("/admin/semester");
    await expect(page.getByRole("heading", { name: "Semester", exact: true })).toBeVisible();

    const start = Date.now();
    await page.getByRole("button", { name: "Buat semester" }).click();
    await expect(page.getByRole("heading", { name: "Buat semester", exact: true })).toBeVisible();
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Admin buka form semester: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });

  test("Admin: waktu buka log perubahan", async ({ page }) => {
    await login(page, AKUN.admin.username, AKUN.admin.role);
    const start = Date.now();
    await page.goto("/admin/log");
    await expect(page.getByRole("heading", { name: "Log perubahan", exact: true })).toBeVisible();
    const durasi = Date.now() - start;
    console.log(`[PERFORMA] Admin log perubahan: ${durasi}ms`);
    expect(durasi).toBeLessThan(AMBANG_LOAD_HALAMAN);
  });
});
