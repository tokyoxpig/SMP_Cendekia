import { test, expect } from "@playwright/test";
import { LABEL, SISWA, SISWA_LAIN_KELAS, konfirmasi, login, pdfDummy, readState, tanpaGulirSamping, harusTidakDitemukan, bukti } from "./bersama";

// Siswa selalu diuji di layar HP (390 x 844 px), bukan desktop. Tiap kasus juga memeriksa halaman
// area siswa tidak punya gulir ke samping, sehingga kebutuhan tampilan HP (Tabel 3.1 No. 6) tercakup semua kasus.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
test.afterEach(async ({ page }) => {
  if (new URL(page.url()).pathname.startsWith("/siswa")) await tanpaGulirSamping(page);
});

test.describe("Siswa - mengerjakan", () => {
  test("TC-SW-01 login siswa dengan akun valid membuka beranda siswa", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await expect(page).toHaveURL(/\/siswa$/);
    await expect(page.getByRole("heading", { name: /Beranda/ }).first()).toBeVisible();
    await bukti(page, page.getByRole("heading", { name: /Beranda/ }).first());
  });

  test("TC-SW-02 siswa yang membuka halaman Guru dialihkan ke beranda siswa", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await page.goto("/guru/kelas");
    await expect(page).toHaveURL(/\/siswa$/);
    await bukti(page);
  });

  test("TC-SW-05 beranda siswa menampilkan tugas uji pada tenggat 7 hari ke depan", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await expect(page.getByText(`${LABEL} Tugas laporan`).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(`${LABEL} Tugas laporan`).filter({ visible: true }).first());
  });

  test("TC-SW-03 siswa hanya melihat mata pelajaran kelasnya", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await page.goto("/siswa/mapel");
    await expect(page.getByText(/Ilmu Pengetahuan Alam|IPA/).filter({ visible: true }).first()).toBeVisible();
    await expect(page.locator("main").getByText("VIII-B")).toHaveCount(0);
    await bukti(page);
  });

  test("TC-SW-06 siswa membuka materi PDF dari guru", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { taId, materialTitle } = readState();
    await page.goto(`/siswa/mapel/${taId}`);
    const tautan = page.getByRole("link", { name: materialTitle! }).first();
    await expect(tautan).toBeVisible();
    await expect(tautan).toContainText(/PDF/);
    await bukti(page, tautan);
    // Materi berkas tunggal dibuka langsung di tab baru lewat rute /buka, yang mengarahkan ke URL berkas bertanda tangan
    const href = (await tautan.getAttribute("href"))!;
    expect(href).toMatch(/\/siswa\/materi\/[0-9a-f-]+\/buka$/);
    const arah = await page.request.get(href, { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(arah.status());
    const lokasi = arah.headers()["location"];
    expect(lokasi).toMatch(/^https?:\/\//);
    const berkas = await page.request.get(lokasi);
    expect(berkas.status()).toBe(200);
    expect(berkas.headers()["content-type"]).toMatch(/pdf/);
  });

  test("TC-SW-07 pengumpulan tugas tanpa berkas, tautan, atau teks ditolak", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { taskId } = readState();
    await page.goto(`/siswa/tugas/${taskId}`);
    await page.getByRole("link", { name: "Kirim tugas" }).click();
    await expect(page).toHaveURL(/kirim=1/);
    await page.getByRole("button", { name: "Kirim", exact: true }).click();
    await expect(page.getByText("Lampirkan berkas, kirim tautan, atau tulis jawaban terlebih dahulu").filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText("Lampirkan berkas, kirim tautan, atau tulis jawaban terlebih dahulu").filter({ visible: true }).first());
  });

  test("TC-SW-08 siswa mengumpulkan tugas berupa berkas PDF dan jawaban teks", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { taskId } = readState();
    await page.goto(`/siswa/tugas/${taskId}?kirim=1`);
    await page.setInputFiles('input[name="file"]', pdfDummy("laporan-rizki.pdf"));
    await page.locator('textarea[name="text_answer"]').fill(`${LABEL} Ringkasan: fotosintesis menghasilkan glukosa dan oksigen.`);
    await page.getByRole("button", { name: "Kirim", exact: true }).click();
    await expect(page.getByText("laporan-rizki.pdf").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Belum ada kiriman")).toHaveCount(0);
    await bukti(page, page.getByText("laporan-rizki.pdf").filter({ visible: true }).first());
  });

  test("TC-SW-09 siswa mengganti jawaban sebelum tugas dinilai", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { taskId } = readState();
    await page.goto(`/siswa/tugas/${taskId}`);
    await page.getByRole("link", { name: "Ubah kiriman" }).click();
    await page.locator('textarea[name="text_answer"]').fill(`${LABEL} Ringkasan revisi: fotosintesis terjadi di kloroplas.`);
    await page.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(page.getByText(/Ringkasan revisi/).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(/Ringkasan revisi/).filter({ visible: true }).first());
  });

  test("TC-SW-11 siswa mengerjakan kuis pilihan ganda dan esai lalu mengirim jawaban", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { quizId } = readState();
    await page.goto(`/siswa/kuis/${quizId}`);
    await page.getByRole("button", { name: "Mulai kerjakan" }).click();
    await konfirmasi(page);
    await expect(page).toHaveURL(/kerjakan/);
    for (let i = 0; i < 2; i++) {
      const pg = page.getByText("Kloroplas", { exact: true });
      if (await pg.isVisible()) await pg.click();
      const esai = page.locator("textarea");
      if (await esai.isVisible()) await esai.fill(`${LABEL} Tumbuhan mengubah cahaya, air, dan karbon dioksida menjadi glukosa.`);
      const next = page.getByRole("button", { name: /Berikutnya|Selanjutnya/ });
      if (i === 0 && (await next.isVisible())) await next.click();
    }
    await page.getByRole("button", { name: "Selesai mengerjakan" }).first().click();
    await konfirmasi(page);
    await expect(page.getByText(/Menunggu penilaian|terkirim|selesai/i).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
    await bukti(page, page.getByText(/Menunggu penilaian|terkirim|selesai/i).filter({ visible: true }).first());
  });

  test("TC-SW-12 kuis yang sudah dikerjakan tidak bisa dimulai lagi", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { quizId } = readState();
    await page.goto(`/siswa/kuis/${quizId}`);
    await expect(page.getByRole("button", { name: "Mulai kerjakan" })).toHaveCount(0);
    await expect(page.getByText(/Menunggu penilaian/).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(/Menunggu penilaian/).filter({ visible: true }).first());
  });

  test("TC-SW-04 siswa kelas lain tidak dapat membuka tugas kelas VIII-A", async ({ page }) => {
    await login(page, SISWA_LAIN_KELAS, "siswa");
    const { taskId } = readState();
    await page.goto(`/siswa/tugas/${taskId}`);
    await harusTidakDitemukan(page);
    await expect(page.getByText(`${LABEL} Tugas laporan`)).toHaveCount(0);
    await bukti(page, page.getByRole("heading", { name: /tidak ditemukan/i }));
  });

  test("TC-SW-13 siswa melihat rekap presensinya", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await page.goto("/siswa/presensi");
    await expect(page.getByText(/Hadir/).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText(/%/).filter({ visible: true }).first()).toBeVisible();
    await bukti(page);
  });

  test("TC-SW-14 waktu muat beranda siswa tidak lebih dari 3 detik", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await page.goto("/siswa/tugas");
    const t0 = Date.now();
    await page.goto("/siswa", { waitUntil: "load" });
    const ms = Date.now() - t0;
    await bukti(page);
    test.info().annotations.push({ type: "waktu-muat-ms", description: String(ms) });
    expect(ms).toBeLessThanOrEqual(3000);
  });
});
