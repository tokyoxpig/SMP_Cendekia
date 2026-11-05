import { expect, test, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

// Akun uji (docs/AKUN-UJI.md). Semua memakai kata sandi yang sama.
export const SANDI = "cendekia2026";
export const GURU = "hendra.saputra"; // IPA VIII-A dan VIII-B, wali VIII-A, ustadz tahfiz VIII-A
export const SISWA = "rizki.maulana"; // VIII-A
export const SISWA_LAIN_KELAS = "syahrul.ramadhan"; // VIII-B

// Penanda data uji agar mudah dikenali dan tidak bentrok antar putaran
export const RUN = process.env.UJI_RUN ?? "manual";
export const LABEL = `[UJI ${RUN}]`;

// Data yang dibuat guru dan dipakai tahap berikutnya
const STATE = path.join(__dirname, "../../../test-results/uji/state.json");
export type State = { taId?: string; taskId?: string; quizId?: string; meetingId?: string; materialTitle?: string };
export function readState(): State {
  try { return JSON.parse(fs.readFileSync(STATE, "utf8")); } catch { return {}; }
}
export function saveState(patch: State) {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  const next = { ...readState(), ...patch };
  fs.writeFileSync(STATE, JSON.stringify(next, null, 2));
  return next;
}

export async function login(page: Page, username: string, role: "guru" | "siswa" | "admin") {
  await page.goto("/masuk");
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(SANDI);
  await Promise.all([page.waitForURL(new RegExp(`/${role}$`), { waitUntil: "domcontentloaded", timeout: 90_000 }), page.locator('button[type="submit"]').click()]);
}

// Waktu WIB untuk input datetime-local, menit ke depan (negatif = lalu)
export function wib(minutesFromNow: number) {
  const d = new Date(Date.now() + minutesFromNow * 60_000 + 7 * 3600_000);
  return d.toISOString().slice(0, 16);
}

// Ruang mapel IPA VIII-A milik guru uji
export async function ruangMapel(page: Page) {
  const s = readState();
  if (s.taId) return s.taId;
  await page.goto("/guru/kelas");
  const link = page.locator("article").filter({ hasText: "VIII-A" }).locator('a[href*="/guru/kelas/"]').first();
  await expect(link).toBeVisible();
  const href = (await link.getAttribute("href"))!;
  const taId = href.split("/")[3];
  saveState({ taId });
  return taId;
}

// Tekan tombol konfirmasi pada dialog aplikasi (bukan window.confirm)
// Tanpa label: tombol terakhir di dialog (tombol konfirmasi, setelah "Batal")
export async function konfirmasi(page: Page, label?: string) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const tombol = label ? dialog.getByRole("button", { name: label }) : dialog.getByRole("button").last();
  await tombol.click();
}

// Berkas dummy
export function pdfDummy(name = "uji.pdf") {
  const body = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
  return { name, mimeType: "application/pdf", buffer: Buffer.from(body) };
}
export function berkasBesar(mb: number) {
  const buf = Buffer.alloc(mb * 1024 * 1024, 0x20);
  buf.write("%PDF-1.4\n");
  return { name: `besar-${mb}mb.pdf`, mimeType: "application/pdf", buffer: buf };
}

// Lebar dokumen tidak melebihi layar (tanpa gulir ke samping)
export async function tanpaGulirSamping(page: Page) {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(scroll, `lebar konten ${scroll}px melebihi layar ${client}px`).toBeLessThanOrEqual(client + 1);
}

// Halaman 404. Kode status tidak bisa diandalkan: setelah streaming dimulai
// Next.js tetap mengirim 200 walau halaman not-found yang dirender.
export async function harusTidakDitemukan(page: Page) {
  await expect(page.getByRole("heading", { name: /tidak ditemukan|could not be found/i })).toBeVisible();
}

// Foto bukti diambil tepat pada saat hasil yang diharapkan terlihat (bukan di akhir tes),
// dengan bingkai merah pada elemen yang membuktikan hasilnya. Disimpan sebagai lampiran
// "bukti" sehingga siapkan_data.py dapat menyalinnya ke folder 05-pengujian/bukti.
let urutBukti = 0;
export async function bukti(page: Page, sorot?: Locator) {
  const info = test.info();
  if (sorot) {
    await sorot.scrollIntoViewIfNeeded();
    await sorot.evaluate((el) => { (el as HTMLElement).style.outline = "3px solid #e11d48"; (el as HTMLElement).style.outlineOffset = "3px"; });
  }
  const file = info.outputPath(`bukti-${++urutBukti}.png`);
  await page.screenshot({ path: file });
  await info.attach("bukti", { path: file, contentType: "image/png" });
  if (sorot) await sorot.evaluate((el) => { (el as HTMLElement).style.outline = ""; (el as HTMLElement).style.outlineOffset = ""; });
}
