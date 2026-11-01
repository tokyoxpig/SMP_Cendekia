import { test, expect } from "@playwright/test";
import { login, AKUN } from "../helpers/login";

test.describe("Guru - kelas dan materi", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, AKUN.guru.username, AKUN.guru.role);
  });

  test("Guru bisa buka daftar kelas yang diampu", async ({ page }) => {
    await page.goto("/guru/kelas");
    await expect(page.getByRole("heading", { name: "Kelas saya" })).toBeVisible();
  });

  test("Guru bisa buka halaman minggu kelas pertama", async ({ page }) => {
    await page.goto("/guru/kelas");
    const firstCard = page.locator('a[href*="/guru/kelas/"][href*="/minggu"]').first();
    await expect(firstCard).toBeVisible();
    const href = await firstCard.getAttribute("href");
    await page.goto(href!);
    await expect(page.getByRole("heading", { name: /Ilmu/ })).toBeVisible();
  });

  test("Guru bisa buka daftar materi kelas", async ({ page }) => {
    await page.goto("/guru/kelas");
    const firstCard = page.locator('a[href*="/guru/kelas/"][href*="/minggu"]').first();
    const href = await firstCard.getAttribute("href");
    const taId = href!.split("/")[3];
    await page.goto(`/guru/kelas/${taId}/materi`);
    await expect(page.getByRole("link", { name: "Tambah materi" })).toBeVisible();
  });

  test("Guru bisa buka halaman tambah materi", async ({ page }) => {
    await page.goto("/guru/kelas");
    const firstCard = page.locator('a[href*="/guru/kelas/"][href*="/minggu"]').first();
    const href = await firstCard.getAttribute("href");
    const taId = href!.split("/")[3];
    await page.goto(`/guru/kelas/${taId}/materi/baru`);
    await expect(page.getByRole("heading", { name: "Materi baru" })).toBeVisible();
  });

  test("Guru dapat menambahkan materi dengan lampiran PDF", async ({ page }) => {
    await page.goto("/guru/kelas");
    const firstCard = page.locator('a[href*="/guru/kelas/"][href*="/minggu"]').first();
    const href = await firstCard.getAttribute("href");
    const taId = href!.split("/")[3];

    await page.goto(`/guru/kelas/${taId}/materi/baru`);

    // Isi judul
    await page.locator('input[name="title"]').fill("Materi Tes Playwright");

    // Buat file PDF dummy kecil untuk upload
    const pdfBuffer = Buffer.from(
      "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Mediabox[0 0 612 792]/Parent 2 0 R/Resources<</Font<</F1 4 0 R>>>>>>endobj 4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj xref 0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000204 00000 n \ntrailer<</Size 5/Root 1 0 R>>startxref 279\n%%EOF",
    );
    await page.setInputFiles('input[name="file"]', {
      name: "materi-tes.pdf",
      mimeType: "application/pdf",
      buffer: pdfBuffer,
    });

    // Tangkap response dari /api/unggah untuk debug
    const uploadResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/unggah"),
      { timeout: 15000 },
    ).catch(() => null);

    // Klik tombol Simpan
    await page.getByRole("button", { name: "Simpan materi" }).click();

    // Tunggu response upload selesai
    const uploadResponse = await uploadResponsePromise;
    if (uploadResponse) {
      const body = await uploadResponse.json().catch(() => ({}));
      if (!body.token) {
        throw new Error(`Upload gagal: ${JSON.stringify(body)}`);
      }
    }

    // saveMaterial redirect ke /minggu?tersimpan=1 setelah simpan
    await page.waitForURL((url) => url.pathname.includes(`/guru/kelas/${taId}`) && !url.pathname.endsWith("/baru"), { timeout: 15000 });
    // Verifikasi berada di halaman yang benar (minggu atau materi)
    expect(page.url()).toContain(`/guru/kelas/${taId}`);
  });
});
