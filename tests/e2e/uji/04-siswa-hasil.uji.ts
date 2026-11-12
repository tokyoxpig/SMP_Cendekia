import { test, expect } from "@playwright/test";
import { LABEL, SISWA, login, readState, bukti, tanpaGulirSamping } from "./bersama";

// Siswa selalu diuji di layar HP (390 x 844 px), bukan desktop. Tiap kasus juga memeriksa halaman
// area siswa tidak punya gulir ke samping, sehingga kebutuhan tampilan HP (Tabel 3.1 No. 6) tercakup semua kasus.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
test.afterEach(async ({ page }) => {
  if (new URL(page.url()).pathname.startsWith("/siswa")) await tanpaGulirSamping(page);
});

test.describe("Siswa - melihat hasil", () => {
  test("TC-SW-15 siswa melihat nilai dan komentar tugas setelah ditampilkan guru", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { taskId } = readState();
    await page.goto(`/siswa/tugas/${taskId}`);
    await expect(page.getByText("85").filter({ visible: true }).first()).toBeVisible();
    // Komentar guru berada di bagian lipat "Komentar (n)"
    await page.getByText(/^Komentar \(\d+\)$/).first().click();
    await expect(page.getByText(`${LABEL} Laporan rapi, tambahkan gambar.`)).toBeVisible();
    await bukti(page, page.getByText(`${LABEL} Laporan rapi, tambahkan gambar.`));
  });

  test("TC-SW-10 jawaban tugas terkunci setelah dinilai", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { taskId } = readState();
    await page.goto(`/siswa/tugas/${taskId}`);
    await expect(page.getByRole("link", { name: /Kirim tugas|Ubah kiriman|Kirim revisi/ })).toHaveCount(0);
    // Membuka form lewat alamat juga tidak memberi tombol simpan
    await page.goto(`/siswa/tugas/${taskId}?kirim=1`);
    await expect(page.getByRole("button", { name: /Kirim|Simpan perubahan/ })).toHaveCount(0);
    await bukti(page);
  });

  test("TC-SW-16 nilai kuis tampil final setelah esai dinilai", async ({ page }) => {
    await login(page, SISWA, "siswa");
    const { quizId } = readState();
    await page.goto(`/siswa/kuis/${quizId}`);
    await expect(page.getByText(/Menunggu penilaian/)).toHaveCount(0);
    await expect(page.getByText("Nilaimu").filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText("Nilaimu").filter({ visible: true }).first());
  });

  test("TC-SW-17 siswa hanya melihat rekap nilai miliknya sendiri", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await page.goto("/siswa/nilai");
    await expect(page.getByText(/Ilmu Pengetahuan Alam|IPA/).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Cut Aisyah")).toHaveCount(0);
    await bukti(page);
  });
  test("TC-SW-18 siswa keluar akun kembali ke landing page dan sesi berakhir", async ({ page }) => {
    await login(page, SISWA, "siswa");
    await page.goto("/keluar");
    await expect(page).toHaveURL(/\/$/);
    await bukti(page);
    await page.goto("/siswa");
    await expect(page).toHaveURL(/\/masuk/);
  });
});
