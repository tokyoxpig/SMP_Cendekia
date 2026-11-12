import { test, expect } from "@playwright/test";
import { GURU, LABEL, login, readState, bukti } from "./bersama";

test.describe("Guru - menilai dan melapor", () => {
  test("TC-GR-26 guru menilai pengumpulan tugas dan menampilkan nilai ke siswa", async ({ page }) => {
    await login(page, GURU, "guru");
    const { taId, taskId } = readState();
    await page.goto(`/guru/kelas/${taId}/tugas/${taskId}`);
    const baris = page.locator("li, tr, article, section").filter({ hasText: "Rizki Maulana" }).filter({ has: page.locator('input[name="score"]') }).first();
    await baris.locator('input[name="score"]').fill("85");
    await baris.locator('textarea[name="feedback"], input[name="feedback"]').first().fill(`${LABEL} Laporan rapi, tambahkan gambar.`);
    await baris.getByRole("button", { name: "Simpan nilai" }).click();
    await expect(page.getByText(/tersimpan|disimpan|Nilai/i).filter({ visible: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "Tampilkan ke siswa" }).first().click();
    await expect(page.getByRole("button", { name: "Sembunyikan" }).first()).toBeVisible();
    await bukti(page, page.getByRole("button", { name: "Sembunyikan" }).first());
  });

  test("TC-GR-27 guru menilai jawaban esai kuis sehingga nilai menjadi final", async ({ page }) => {
    await login(page, GURU, "guru");
    const { taId, quizId } = readState();
    await page.goto(`/guru/kelas/${taId}/kuis/${quizId}/esai`);
    const baris = page.locator("li, tr, article, form").filter({ hasText: "Rizki Maulana" }).filter({ has: page.locator('input[name="score"]') }).first();
    await baris.locator('input[name="score"]').fill("7");
    await baris.getByRole("button", { name: /Simpan/ }).click();
    await expect(page.getByText(/Dinilai 7/).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(/Dinilai 7/).filter({ visible: true }).first());
  });

  test("TC-GR-28 guru melihat rekap nilai dan mengekspornya ke CSV", async ({ page }) => {
    await login(page, GURU, "guru");
    const { taId } = readState();
    await page.goto(`/guru/kelas/${taId}/nilai`);
    await expect(page.getByText("Rizki Maulana").filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText("Rizki Maulana").filter({ visible: true }).first());
    const [unduh] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /CSV|Unduh/ }).first().click()]);
    expect(unduh.suggestedFilename()).toMatch(/\.csv$/);
  });

  test("TC-GR-29 wali kelas melihat rekap nilai lintas mata pelajaran", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/guru/wali");
    const href = await page.locator('main a[href*="/guru/wali/"]').first().getAttribute("href");
    const kelas = href!.split("/").slice(0, 4).join("/");
    await page.goto(`${kelas}/nilai`);
    await expect(page.getByText("Rizki Maulana").filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText("Rizki Maulana").filter({ visible: true }).first());
  });

  test("TC-GR-30 wali kelas mengunduh ringkasan laporan PDF siswa", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/guru/wali");
    const href = await page.locator('main a[href*="/guru/wali/"]').first().getAttribute("href");
    const kelas = href!.split("/").slice(0, 4).join("/");
    await page.goto(`${kelas}/laporan`);
    // Baris siswa: <p>nama</p> di dalam blok nama, lalu blok tombol di sebelahnya
    const baris = page.getByText("Rizki Maulana", { exact: true }).filter({ visible: true }).locator("xpath=../..");
    const tautan = baris.getByRole("link", { name: "PDF minggu ini" });
    await expect(tautan).toHaveAttribute("href", /\/laporan\/unduh/);
    // Pembuatan PDF butuh puluhan detik di basis data pilot
    const [unduh] = await Promise.all([page.waitForEvent("download", { timeout: 150_000 }), tautan.click()]);
    expect(unduh.suggestedFilename()).toMatch(/rizki-maulana\.pdf$/);
    const isi = await unduh.createReadStream().then(async (st) => { const c: Buffer[] = []; for await (const x of st) c.push(x as Buffer); return Buffer.concat(c); });
    expect(isi.subarray(0, 5).toString()).toBe("%PDF-");
    await bukti(page, tautan);
  });
  test("TC-GR-31 guru keluar akun kembali ke landing page dan sesi berakhir", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/keluar");
    await expect(page).toHaveURL(/\/$/);
    await bukti(page);
    await page.goto("/guru");
    await expect(page).toHaveURL(/\/masuk/);
  });
});
