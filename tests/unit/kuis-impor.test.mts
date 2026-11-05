// Uji impor soal kuis dari teks/berkas: format template, validasi R-20/US-6, dan .docx.
// Jalankan: npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { IMPORT_TEMPLATE, docxToText, parseQuizText } from "@/lib/quiz-import";

test("contoh template terbaca tanpa galat", () => {
  const qs = parseQuizText(IMPORT_TEMPLATE);
  assert.equal(qs.length, 3);
  assert.deepEqual(qs.map((q) => q.errors), [[], [], []]);
  assert.deepEqual(qs[0], {
    number: 1,
    type: "pg",
    prompt: "Ibukota Indonesia adalah ...",
    options: ["Bandung", "Jakarta", "Surabaya", "Medan"],
    correct: 1,
    points: 2,
    errors: [],
  });
  assert.equal(qs[1].points, 1); // POIN tidak ditulis = 1
  assert.equal(qs[2].type, "esai");
  assert.equal(qs[2].points, 10);
});

test("judul sebelum soal diabaikan, pertanyaan boleh beberapa baris", () => {
  const qs = parseQuizText("KUIS IPA KELAS VIII\nKerjakan dengan jujur.\n\n1. Perhatikan pernyataan berikut:\n1) Hewan\n2) Tumbuhan\nManakah yang benar?\na) Hanya 1\nb) Hanya 2\nkunci jawaban = b\nskor: 1,5");
  assert.equal(qs.length, 1);
  assert.equal(qs[0].prompt, "Perhatikan pernyataan berikut:\n1) Hewan\n2) Tumbuhan\nManakah yang benar?");
  assert.deepEqual(qs[0].options, ["Hanya 1", "Hanya 2"]);
  assert.equal(qs[0].correct, 1);
  assert.equal(qs[0].points, 1.5);
  assert.deepEqual(qs[0].errors, []);
});

test("soal PG tanpa kunci atau kunci salah ditolak (US-6)", () => {
  const [noKey, wrongKey] = parseQuizText("1. Soal\nA. x\nB. y\n2. Soal\nA. x\nB. y\nKUNCI: D");
  assert.match(noKey.errors[0], /Kunci jawaban belum diisi/);
  assert.match(wrongKey.errors[0], /tidak cocok/);
});

test("2 sampai 5 pilihan, huruf berurutan (R-20)", () => {
  const [one, six, skip] = parseQuizText(
    "1. Satu pilihan\nA. x\nKUNCI: A\n" +
      "2. Enam pilihan\nA. a\nB. b\nC. c\nD. d\nE. e\nF. f\nKUNCI: A\n" +
      "3. Huruf lompat\nA. a\nC. c\nKUNCI: A",
  );
  assert.match(one.errors.join(), /minimal 2/);
  assert.match(six.errors.join(), /paling banyak 5/);
  assert.match(skip.errors.join(), /berurutan A, B/);
});

test("esai dengan KUNCI dan poin tidak valid dilaporkan", () => {
  const [essay, points] = parseQuizText("1. Jelaskan!\nKUNCI: A\n2. Jelaskan lagi!\nPOIN: 0");
  assert.match(essay.errors[0], /esai tidak memakai KUNCI/);
  assert.match(points.errors[0], /Poin "0" tidak valid/);
});

test(".docx dengan penomoran otomatis Word", () => {
  const p = (text: string, level?: number) =>
    `<w:p>${level === undefined ? "" : `<w:pPr><w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="1"/></w:numPr></w:pPr>`}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
  const xml = `<?xml version="1.0"?><w:document xmlns:w="x"><w:body>${[
    p("Kuis Matematika"),
    p("Hasil 2 &amp; 3 dikali adalah ...", 0),
    p("5", 1),
    p("6", 1),
    p("KUNCI: B"),
    p("Jelaskan cara menghitung luas lingkaran!", 0),
    p("POIN: 5"),
  ].join("")}</w:body></w:document>`;
  const text = docxToText(zipSync({ "word/document.xml": strToU8(xml) }));
  assert.ok(text);
  // Nomor otomatis Word ditulis ulang agar terbaca guru di kotak teks
  assert.equal(
    text,
    ["Kuis Matematika", "1. Hasil 2 & 3 dikali adalah ...", "A. 5", "B. 6", "KUNCI: B", "2. Jelaskan cara menghitung luas lingkaran!", "POIN: 5"].join("\n"),
  );
  const qs = parseQuizText(text);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].prompt, "Hasil 2 & 3 dikali adalah ...");
  assert.deepEqual(qs[0].options, ["5", "6"]);
  assert.equal(qs[0].correct, 1);
  assert.equal(qs[1].type, "esai");
  assert.deepEqual(qs.flatMap((q) => q.errors), []);
});

test("berkas bukan .docx menghasilkan null", () => {
  assert.equal(docxToText(strToU8("bukan zip")), null);
  assert.equal(docxToText(zipSync({ "lain.txt": strToU8("x") })), null);
});
