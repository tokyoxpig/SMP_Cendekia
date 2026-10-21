// Uji aturan impor CSV (US-03): pembacaan CSV, username otomatis, dan pratinjau.
// Jalankan: npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeUtf8, parseCsv, csvCell } from "@/lib/import/csv";
import { pickUsername, usernameBase } from "@/lib/import/username";
import { buildPreview, checkHeader } from "@/lib/import/rows";

test("CSV titik koma, BOM, kutipan, dan baris kosong", () => {
  const t = parseCsv('\uFEFFnama;nisn;kelas;nama_wali;wa_wali\r\n"Cut; Nyak";0012345678;viii-a;"Teuku ""Ali""";0812-3456-7890\r\n\r\n');
  assert.deepEqual(t.header, ["nama", "nisn", "kelas", "nama_wali", "wa_wali"]);
  assert.equal(t.rows.length, 1);
  assert.deepEqual(t.rows[0].cells, ["Cut; Nyak", "0012345678", "viii-a", 'Teuku "Ali"', "0812-3456-7890"]);
  assert.equal(t.rows[0].line, 2);
});

test("berkas bukan UTF-8 ditolak", () => {
  assert.equal(decodeUtf8(new Uint8Array([0x4e, 0xe9, 0x6e])), null); // "Nén" dalam Windows-1252
  assert.equal(decodeUtf8(new TextEncoder().encode("Né")), "Né");
});

test("sel CSV keluaran tidak dijalankan sebagai rumus", () => {
  assert.equal(csvCell("=1+1"), "'=1+1");
  assert.equal(csvCell("a;b"), '"a;b"');
});

test("username guru najwa.amalia, lalu najwa.amalia2", () => {
  const taken = new Set(["najwa.amalia"]);
  assert.equal(usernameBase("Najwa  Amalia"), "najwa.amalia");
  assert.equal(usernameBase("Teuku Muhammad Ridwan"), "teuku.ridwan");
  assert.equal(usernameBase("Zoë"), "zoe");
  assert.equal(usernameBase("Ai"), "ai0");
  assert.equal(pickUsername("najwa.amalia", taken), "najwa.amalia2");
  assert.equal(pickUsername("najwa.amalia", taken), "najwa.amalia3");
});

test("pratinjau siswa menandai baris bermasalah dengan alasannya", () => {
  const csv = [
    "nama,nisn,kelas,nama_wali,wa_wali",
    "Rizki Maulana,0012345678,VIII-A,Pak Maulana,081234567890",
    "Siti Rahmah,,viii-a,,",
    "Dobel,0012345678,VIII-A,,",
    "Kelas Salah,111,IX-Z,,",
    "Wa Salah,222,,,08abc",
    "Sudah Ada,333,,,",
    "Excel,1.23E+09,,,",
  ].join("\n");
  const table = parseCsv(csv);
  assert.equal(checkHeader(table, "siswa"), null);
  const p = buildPreview(table, "siswa", {
    classByName: new Map([["VIII-A", "kelas-a"]]),
    nisnTaken: new Map([["333", "333"]]),
    usernames: new Set(["siti.rahmah"]),
  });
  const byLine = Object.fromEntries(p.rows.map((r) => [r.line, r]));
  assert.equal(byLine[2].username, "0012345678");
  assert.equal(byLine[2].waWali, "6281234567890");
  assert.equal(byLine[2].classId, "kelas-a");
  assert.equal(byLine[3].username, "siti.rahmah2");
  assert.match(byLine[4].errors.join(), /baris 2/);
  assert.match(byLine[5].errors.join(), /IX-Z/);
  assert.match(byLine[6].errors.join(), /WhatsApp/);
  assert.match(byLine[7].errors.join(), /sudah terdaftar/);
  assert.match(byLine[8].errors.join(), /Teks/);
  assert.equal(p.valid, 2);
  assert.equal(p.invalid, 5);
});

test("template salah ditolak dengan nama kolom yang kurang", () => {
  assert.match(checkHeader(parseCsv("nama,username\nA,b"), "siswa") ?? "", /nisn/);
  assert.equal(checkHeader(parseCsv("nama,nip\nNajwa Amalia,"), "guru"), null);
});
