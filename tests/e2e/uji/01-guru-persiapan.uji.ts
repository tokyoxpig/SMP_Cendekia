import { test, expect } from "@playwright/test";
import { GURU, LABEL, SANDI, berkasBesar, konfirmasi, login, pdfDummy, readState, ruangMapel, saveState, tanpaGulirSamping, wib, harusTidakDitemukan, bukti } from "./bersama";

test.describe("Guru - persiapan konten", () => {
  test("TC-GR-01 login guru dengan akun valid membuka beranda guru", async ({ page }) => {
    await login(page, GURU, "guru");
    await expect(page).toHaveURL(/\/guru$/);
    await expect(page.getByRole("heading", { name: "Beranda" })).toBeVisible();
    await bukti(page, page.getByRole("heading", { name: "Beranda" }));
  });

  test("TC-GR-02 login dengan kata sandi salah ditolak dengan pesan umum", async ({ page }) => {
    await page.goto("/masuk");
    await page.locator('input[name="username"]').fill(GURU);
    await page.locator('input[name="password"]').fill("salah-sandi-123");
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText("Username atau kata sandi salah")).toBeVisible();
    await expect(page).toHaveURL(/\/masuk/);
    await bukti(page, page.getByText("Username atau kata sandi salah"));
    // Login berhasil sesudahnya menghapus hitungan gagal (R-08)
    await page.locator('input[name="password"]').fill(SANDI);
    await Promise.all([page.waitForURL(/\/guru$/), page.locator('button[type="submit"]').click()]);
  });

  test("TC-GR-03 guru hanya melihat ruang mapel yang diampu", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/guru/kelas");
    const isi = page.locator("main");
    await expect(isi.getByText(/VIII-A/).filter({ visible: true }).first()).toBeVisible();
    await expect(isi.getByText(/Matematika/)).toHaveCount(0);
    await bukti(page, isi.getByText(/VIII-A/).filter({ visible: true }).first());
    await ruangMapel(page);
  });

  test("TC-GR-04 guru yang membuka halaman Admin dialihkan ke beranda guru", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/admin/pengguna");
    await expect(page).toHaveURL(/\/guru$/);
    await bukti(page);
  });

  test("TC-GR-05 guru tidak dapat membuka ruang mapel guru lain", async ({ page, browser }) => {
    const ctx = await browser.newContext();
    const lain = await ctx.newPage();
    await login(lain, "rahmi.fitria", "guru");
    await lain.goto("/guru/kelas");
    const href = await lain.locator("article").filter({ hasText: "VIII-A" }).locator('a[href*="/guru/kelas/"]').first().getAttribute("href");
    await ctx.close();
    await login(page, GURU, "guru");
    await page.goto(href!);
    await harusTidakDitemukan(page);
    await expect(page.getByText("Matematika")).toHaveCount(0);
    await bukti(page, page.getByRole("heading", { name: /tidak ditemukan/i }));
  });

  test("TC-GR-06 guru menambah minggu baru pada ruang mapel", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/minggu/baru`);
    await page.locator("#title").fill(`${LABEL} Minggu pengujian`);
    await page.getByRole("button", { name: "Simpan minggu" }).click();
    await expect(page).toHaveURL(/minggu\?tersimpan=1/);
    await expect(page.getByText(`${LABEL} Minggu pengujian`).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(`${LABEL} Minggu pengujian`).filter({ visible: true }).first());
  });

  test("TC-GR-07 guru menambah materi berupa berkas PDF", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    const title = `${LABEL} Materi PDF`;
    await page.goto(`/guru/kelas/${taId}/materi/baru`);
    await page.locator("#title").fill(title);
    await page.setInputFiles('input[name="file"]', pdfDummy("materi-uji.pdf"));
    await page.getByRole("button", { name: "Simpan materi" }).click();
    await expect(page).toHaveURL(/minggu\?tersimpan=1/, { timeout: 30_000 });
    await expect(page.getByText(title).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(title).filter({ visible: true }).first());
    saveState({ materialTitle: title });
  });

  test("TC-GR-08 guru menambah materi berupa tautan", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    const title = `${LABEL} Materi tautan`;
    await page.goto(`/guru/kelas/${taId}/materi/baru`);
    await page.locator("#title").fill(title);
    // Form materi menampilkan berkas dan tautan sekaligus (tautan opsional)
    await page.locator("#link_url").fill("https://drive.google.com/file/d/uji-materi/view");
    await page.getByRole("button", { name: "Simpan materi" }).click();
    await expect(page).toHaveURL(/minggu\?tersimpan=1/);
    await expect(page.getByText(title).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(title).filter({ visible: true }).first());
  });

  test("TC-GR-09 berkas materi dengan format tidak didukung ditolak", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/materi/baru`);
    await page.locator("#title").fill(`${LABEL} Materi format salah`);
    await page.setInputFiles('input[name="file"]', { name: "program.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ uji") });
    await page.getByRole("button", { name: "Simpan materi" }).click();
    await expect(page.getByText(/format|tidak didukung|tidak diterima|PDF, DOCX/i).filter({ visible: true }).first()).toBeVisible();
    await expect(page).toHaveURL(/materi\/baru/);
    await bukti(page, page.getByText(/format|tidak didukung|tidak diterima|PDF, DOCX/i).filter({ visible: true }).first());
  });

  test("TC-GR-10 berkas materi lebih dari 10 MB ditolak", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/materi/baru`);
    await page.locator("#title").fill(`${LABEL} Materi terlalu besar`);
    await page.setInputFiles('input[name="file"]', berkasBesar(11));
    await page.getByRole("button", { name: "Simpan materi" }).click();
    await expect(page.getByText(/10 MB|terlalu besar|melebihi/i).filter({ visible: true }).first()).toBeVisible();
    await expect(page).toHaveURL(/materi\/baru/);
    await bukti(page, page.getByText(/10 MB|terlalu besar|melebihi/i).filter({ visible: true }).first());
  });

  test("TC-GR-11 guru membuat tugas dengan jadwal buka, tenggat, dan jenis pengumpulan", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/tugas/baru`);
    await page.locator("#title").fill(`${LABEL} Tugas laporan`);
    await page.locator("#instructions").fill("Kumpulkan laporan pengamatan dalam PDF dan tulis ringkasannya.");
    await page.locator("#opens_at").fill(wib(-10));
    await page.locator("#due_at").fill(wib(3 * 24 * 60));
    await page.locator('label:has(input[name="submission_types"][value="teks"])').click();
    await page.getByRole("button", { name: "Buat tugas" }).click();
    await expect(page).toHaveURL(/tugas\/[0-9a-f-]+\?baru=1/);
    await bukti(page);
    const taskId = page.url().split("/tugas/")[1].split("?")[0];
    saveState({ taskId });
  });

  test("TC-GR-12 tugas dengan tanggal buka setelah tenggat ditolak", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/tugas/baru`);
    await page.locator("#title").fill(`${LABEL} Tugas jadwal salah`);
    await page.locator("#opens_at").fill(wib(5 * 24 * 60));
    await page.locator("#due_at").fill(wib(60));
    await page.getByRole("button", { name: "Buat tugas" }).click();
    await expect(page.getByText(/tenggat|dibuka|buka/i).filter({ visible: true }).first()).toBeVisible();
    await expect(page).toHaveURL(/tugas\/baru/);
    await bukti(page);
  });

  test("TC-GR-13 guru membuat kuis dengan jadwal dan durasi", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/kuis/baru`);
    await page.locator("#title").fill(`${LABEL} Kuis sel`);
    await page.locator("#duration_minutes").fill("30");
    await page.locator("#opens_at").fill(wib(-5));
    await page.locator("#closes_at").fill(wib(2 * 24 * 60));
    await page.getByRole("button", { name: "Lanjut susun soal" }).click();
    await expect(page).toHaveURL(/kuis\/[0-9a-f-]+$/);
    await bukti(page);
    saveState({ quizId: page.url().split("/kuis/")[1] });
  });

  test("TC-GR-14 guru menambah soal pilihan ganda dengan kunci jawaban", async ({ page }) => {
    await login(page, GURU, "guru");
    const { taId, quizId } = readState();
    await page.goto(`/guru/kelas/${taId}/kuis/${quizId}`);
    await page.locator("#prompt").fill("Organel tempat fotosintesis adalah ...");
    await page.locator('[name="option_0"]').fill("Mitokondria");
    await page.locator('[name="option_1"]').fill("Kloroplas");
    await page.locator('[name="option_2"]').fill("Ribosom");
    await page.locator('input[name="correct"][value="1"]').check({ force: true });
    await page.locator("#points").fill("2");
    await page.getByRole("button", { name: "Tambah soal" }).click();
    await expect(page.getByText("Soal ditambahkan").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Organel tempat fotosintesis adalah ...")).toBeVisible();
    await bukti(page, page.getByText("Organel tempat fotosintesis adalah ..."));
  });

  test("TC-GR-15 soal pilihan ganda tanpa kunci jawaban ditolak", async ({ page }) => {
    await login(page, GURU, "guru");
    const { taId, quizId } = readState();
    await page.goto(`/guru/kelas/${taId}/kuis/${quizId}`);
    await page.locator("#prompt").fill("Soal tanpa kunci");
    await page.locator('[name="option_0"]').fill("A");
    await page.locator('[name="option_1"]').fill("B");
    await page.getByRole("button", { name: "Tambah soal" }).click();
    await expect(page.getByText(/kunci jawaban/i).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Soal tanpa kunci", { exact: true })).toHaveCount(0);
    await bukti(page);
  });

  test("TC-GR-16 guru menambah soal esai", async ({ page }) => {
    await login(page, GURU, "guru");
    const { taId, quizId } = readState();
    await page.goto(`/guru/kelas/${taId}/kuis/${quizId}`);
    await page.getByRole("radiogroup", { name: "Jenis soal" }).getByText("Esai").click();
    await page.locator("#prompt").fill("Jelaskan proses fotosintesis secara singkat.");
    await page.locator("#points").fill("8");
    await page.getByRole("button", { name: "Tambah soal" }).click();
    await expect(page.getByText("Jelaskan proses fotosintesis secara singkat.")).toBeVisible();
    await bukti(page, page.getByText("Jelaskan proses fotosintesis secara singkat."));
  });

  test("TC-GR-17 guru menerbitkan kuis ke siswa", async ({ page }) => {
    await login(page, GURU, "guru");
    const { taId, quizId } = readState();
    await page.goto(`/guru/kelas/${taId}/kuis/${quizId}`);
    await page.getByRole("button", { name: "Terbitkan ke siswa" }).click();
    await konfirmasi(page);
    await expect(page.getByText(/Kuis diterbitkan/).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(/Kuis diterbitkan/).filter({ visible: true }).first());
  });

  test("TC-GR-18 guru mengimpor soal kuis dari teks menjadi kuis draf", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/kuis/impor`);
    await page.locator("#title").fill(`${LABEL} Kuis impor`);
    await page.getByRole("button", { name: "Pakai contoh" }).click();
    await expect(page.getByText("Siap disimpan")).toBeVisible();
    await bukti(page, page.getByText("Siap disimpan"));
    await page.getByRole("button", { name: "Simpan sebagai kuis draf" }).click();
    await expect(page).toHaveURL(/kuis\/[0-9a-f-]+\?impor=3/);
    await expect(page.getByText(/3 soal diimpor sebagai kuis draf/)).toBeVisible();
    await bukti(page, page.getByText(/3 soal diimpor sebagai kuis draf/));
  });

  test("TC-GR-19 guru mencatat presensi pertemuan hari ini", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/presensi/baru`);
    await page.locator("#topic").fill(`${LABEL} Pertemuan pengujian`);
    await page.getByRole("button", { name: "Simpan presensi" }).click();
    await expect(page).toHaveURL(/presensi\/[0-9a-f-]+\?tersimpan=1/);
    await bukti(page);
    saveState({ meetingId: page.url().split("/presensi/")[1].split("?")[0] });
  });

  test("TC-GR-20 presensi bertanggal besok ditolak", async ({ page }) => {
    await login(page, GURU, "guru");
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/presensi/baru`);
    const besok = new Date(Date.now() + 7 * 3600_000 + 24 * 3600_000).toISOString().slice(0, 10);
    await page.locator("#meeting_date").fill(besok);
    await page.locator("#topic").fill(`${LABEL} Pertemuan besok`);
    await page.getByRole("button", { name: "Simpan presensi" }).click();
    // Ditolak oleh validasi browser (batas max = hari ini) atau oleh server
    const validBrowser = await page.locator("#meeting_date").evaluate((el) => (el as HTMLInputElement).validity.valid);
    if (validBrowser) await expect(page.getByText(/hari ini atau sebelumnya/i).filter({ visible: true }).first()).toBeVisible();
    await expect(page).toHaveURL(/presensi\/baru/);
    await bukti(page, page.locator("#meeting_date"));
  });

  test("TC-GR-21 ustadz tahfiz mencatat setoran hafalan siswa", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/guru/tahfiz");
    await page.locator('a[href*="/guru/tahfiz/"]').first().click();
    await page.locator('select[name="student_id"]').selectOption({ label: "Rizki Maulana" });
    await page.locator('select[name="surah"]').selectOption({ index: 1 });
    await page.locator('input[name="ayat_mulai"]').fill("1");
    await page.locator('input[name="ayat_selesai"]').fill("5");
    await page.locator('select[name="predikat"]').selectOption({ index: 1 });
    await page.locator('textarea[name="catatan"], input[name="catatan"]').first().fill(`${LABEL} setoran pengujian`);
    await page.getByRole("button", { name: "Catat setoran" }).click();
    // Entri baru tidak berpindah halaman: pesan sukses tampil dan riwayat bertambah
    await expect(page.getByText("Setoran tercatat.").filter({ visible: true }).first()).toBeVisible();
    // Teks yang sama ada di kartu HP (tersembunyi di desktop), jadi ambil yang terlihat
    await expect(page.getByText(`${LABEL} setoran pengujian`).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(`${LABEL} setoran pengujian`).filter({ visible: true }).first());
  });

  test("TC-GR-22 hafalan dengan ayat melebihi jumlah ayat surah ditolak", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/guru/tahfiz");
    await page.locator('a[href*="/guru/tahfiz/"]').first().click();
    await page.locator('select[name="student_id"]').selectOption({ label: "Rizki Maulana" });
    await page.locator('select[name="surah"]').selectOption({ index: 1 }); // Al-Fatihah: 7 ayat
    await page.locator('input[name="ayat_mulai"]').fill("1");
    await page.locator('input[name="ayat_selesai"]').fill("20");
    await page.locator('select[name="predikat"]').selectOption({ index: 1 });
    await page.getByRole("button", { name: "Catat setoran" }).click();
    // Ditolak oleh validasi browser (max = jumlah ayat) atau oleh basis data
    const valid = await page.locator('input[name="ayat_selesai"]').evaluate((el) => (el as HTMLInputElement).validity.valid);
    if (valid) await expect(page.getByText(/ayat/i).filter({ hasText: /melebihi|lebih|hanya|maksimal/i }).first()).toBeVisible();
    await expect(page.getByText("Setoran tercatat.")).toHaveCount(0);
    await bukti(page, page.locator('input[name="ayat_selesai"]'));
  });

  test("TC-GR-23 kata sandi baru kurang dari 8 karakter ditolak", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/guru/akun");
    await page.locator('input[name="current"]').fill(SANDI);
    await page.locator('input[name="next"]').fill("1234");
    await page.locator('input[name="confirm"]').fill("1234");
    await page.getByRole("button", { name: /Ganti|Simpan/ }).first().click();
    await expect(page.getByText(/minimal 8 karakter/i).filter({ visible: true }).first()).toBeVisible();
    await bukti(page, page.getByText(/minimal 8 karakter/i).filter({ visible: true }).first());
  });

  test("TC-GR-24 tampilan HP 360 px tanpa gulir ke samping", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await login(page, GURU, "guru");
    await tanpaGulirSamping(page);
    await bukti(page);
    const taId = await ruangMapel(page);
    await page.goto(`/guru/kelas/${taId}/minggu`);
    await tanpaGulirSamping(page);
    await bukti(page);
    await page.goto(`/guru/kelas/${taId}/presensi/baru`);
    await tanpaGulirSamping(page);
    await bukti(page);
  });

  test("TC-GR-25 waktu muat beranda guru tidak lebih dari 3 detik", async ({ page }) => {
    await login(page, GURU, "guru");
    await page.goto("/guru/kelas"); // pemanasan kompilasi halaman di mode dev
    const t0 = Date.now();
    await page.goto("/guru", { waitUntil: "load" });
    const ms = Date.now() - t0;
    await bukti(page);
    test.info().annotations.push({ type: "waktu-muat-ms", description: String(ms) });
    expect(ms).toBeLessThanOrEqual(3000);
  });
});
