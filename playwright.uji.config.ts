import { defineConfig, devices } from "@playwright/test";

// Pengujian black box per peran (bahan subbab 4.3 laporan dan Excel test design).
// Alur lintas peran berjalan berurutan: guru menyiapkan konten -> siswa mengerjakan ->
// guru menilai -> siswa melihat hasil. Setiap kasus menyimpan foto bukti.
// Jalankan: npx playwright test -c playwright.uji.config.ts
// Penanda putaran memakai waktu WIB, mis. 20261105-2115
process.env.UJI_RUN ||= new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 16).replace(/-/g, "").replace("T", "-").replace(":", "");

export default defineConfig({
  testDir: "./tests/e2e/uji",
  testMatch: /.*\.uji\.ts/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // Basis data pilot berada di eu-north-1 (~250 ms per query), jadi batas tunggu dibuat longgar.
  // Kecepatan dinilai terpisah oleh TC-GR-25 dan TC-SW-14.
  timeout: 180_000,
  expect: { timeout: 45_000 },
  outputDir: "./test-results/uji/artefak",
  reporter: [["list"], ["json", { outputFile: "./test-results/uji/hasil.json" }], ["html", { outputFolder: "./test-results/uji/laporan", open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    // Bukti berupa foto yang diambil tes pada saat hasil terlihat (helper bukti() di bersama.ts).
    // Tangkapan layar otomatis hanya untuk kasus gagal, menunjukkan kondisi saat gagal.
    video: "off",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    viewport: { width: 1280, height: 800 },
  },
  // Satu project: file 01 -> 04 berjalan berurutan (1 worker) sehingga tahap siswa tetap
  // dijalankan walau ada kasus guru yang gagal, dan laporan selalu memuat semua kasus.
  projects: [{ name: "uji-per-peran", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/masuk",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
