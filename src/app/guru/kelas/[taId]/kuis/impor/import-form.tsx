"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { Check, DownloadSimple, Warning } from "@phosphor-icons/react";
import { importQuiz } from "@/app/guru/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { StatusChip } from "@/components/ui/status-chip";
import { SectionField } from "@/components/section-field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { formatScore } from "@/lib/format";
import { IMPORT_MAX_CHARS, IMPORT_MAX_QUESTIONS, IMPORT_TEMPLATE, docxToText, parseQuizText } from "@/lib/quiz-import";

const LETTERS = ["A", "B", "C", "D", "E", "F"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function ImportQuizForm({
  taId,
  sections,
  defaultSection,
}: {
  taId: string;
  sections: { id: string; title: string }[];
  defaultSection: string | null;
}) {
  const { state, pending, onSubmit } = useFormAction(importQuiz.bind(null, taId));
  const [raw, setRaw] = useState("");
  const [fileNote, setFileNote] = useState<{ ok: boolean; text: string } | null>(null);

  // Pratinjau langsung di browser; server mengurai ulang saat menyimpan
  const questions = useMemo(() => parseQuizText(raw), [raw]);
  const broken = questions.filter((q) => q.errors.length).length;
  const pgCount = questions.filter((q) => q.type === "pg").length;
  const tooMany = questions.length > IMPORT_MAX_QUESTIONS;
  const canSave = questions.length > 0 && broken === 0 && !tooMany && raw.length <= IMPORT_MAX_CHARS;

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const name = file.name.toLowerCase();
    if (file.size > MAX_FILE_BYTES) return setFileNote({ ok: false, text: "Berkas lebih dari 5 MB. Bagi soal menjadi beberapa berkas." });

    const bytes = new Uint8Array(await file.arrayBuffer());
    let content: string | null = null;
    if (name.endsWith(".docx")) content = docxToText(bytes);
    else if (name.endsWith(".txt")) {
      try {
        content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        return setFileNote({ ok: false, text: "Berkas .txt harus disimpan dengan encoding UTF-8." });
      }
    } else {
      return setFileNote({ ok: false, text: "Pilih berkas .docx atau .txt. Untuk PDF, salin isinya lalu tempel di kotak teks." });
    }
    if (content === null) return setFileNote({ ok: false, text: "Berkas tidak bisa dibaca. Pastikan berkas Word berformat .docx (bukan .doc)." });
    setRaw(content);
    setFileNote({ ok: true, text: `Isi ${file.name} dimuat ke kotak teks. Periksa pratinjau di bawah.` });
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([IMPORT_TEMPLATE], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "contoh-soal-kuis.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <FormMessage state={state} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Judul kuis" htmlFor="title" error={state?.fieldErrors?.title}>
          <Input id="title" name="title" required maxLength={160} placeholder="Mis. Kuis sel dan fotosintesis" />
        </Field>
        <SectionField sections={sections} defaultValue={defaultSection} />
      </div>

      <div className="grid gap-3 rounded-kontrol bg-lembar-2 px-4 py-3 text-sm text-tinta-2">
        <p className="font-medium text-tinta">Format soal</p>
        <ul className="grid list-disc gap-1 pl-5">
          <li>Awali setiap soal dengan nomor dan titik, misalnya <code>1.</code></li>
          <li>Pilihan ganda: tulis pilihan <code>A.</code> sampai <code>E.</code> (2 sampai 5 pilihan), lalu baris <code>KUNCI: B</code>.</li>
          <li>Soal tanpa pilihan dianggap esai dan dinilai manual.</li>
          <li><code>POIN: 2</code> boleh tidak ditulis (bawaannya 1 poin).</li>
          <li>Penomoran otomatis Word juga terbaca: soal di level pertama, pilihan di level kedua (tekan Tab).</li>
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="kedua" size="sm" onClick={downloadTemplate}>
            <DownloadSimple aria-hidden /> Unduh contoh (.txt)
          </Button>
          <Button variant="polos" size="sm" onClick={() => setRaw(IMPORT_TEMPLATE)}>
            Pakai contoh
          </Button>
        </div>
      </div>

      <div className="grid gap-3">
        <Field label="Pilih berkas (opsional)" htmlFor="berkas" hint="Berkas .docx atau .txt. Isinya dimuat ke kotak teks di bawah dan bisa disunting.">
          <Input id="berkas" type="file" accept=".docx,.txt" onChange={readFile} />
        </Field>
        {fileNote ? <p className={fileNote.ok ? "text-sm text-sukses" : "text-sm text-merah"}>{fileNote.text}</p> : null}
        <Field label="Teks soal" htmlFor="raw_text">
          <Textarea
            id="raw_text"
            name="raw_text"
            rows={14}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={IMPORT_TEMPLATE}
            className="font-mono text-sm"
          />
        </Field>
      </div>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display font-bold">Pratinjau</h3>
          {questions.length ? (
            <>
              <StatusChip>{questions.length} soal</StatusChip>
              <StatusChip>
                {pgCount} pilihan ganda · {questions.length - pgCount} esai
              </StatusChip>
              {broken ? <StatusChip tone="merah">{broken} bermasalah</StatusChip> : <StatusChip tone="sukses">Siap disimpan</StatusChip>}
            </>
          ) : null}
        </div>
        {tooMany ? <p className="text-sm text-merah">Paling banyak {IMPORT_MAX_QUESTIONS} soal sekali impor. Bagi menjadi beberapa kuis.</p> : null}
        {questions.length === 0 ? (
          <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
            Soal yang terbaca akan tampil di sini.
          </p>
        ) : (
          <ol className="grid gap-3">
            {questions.map((q) => (
              <li
                key={q.number}
                className={
                  q.errors.length
                    ? "rounded-panel border border-merah bg-merah-muda/40 p-4"
                    : "rounded-panel border border-garis p-4"
                }
              >
                <div className="flex items-start gap-3">
                  <span className="angka mt-0.5 font-display font-bold text-tinta-2">{q.number}.</span>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line break-words">{q.prompt || <em className="text-tinta-2">(pertanyaan kosong)</em>}</p>
                    {q.type === "pg" ? (
                      <ul className="mt-2 grid gap-1">
                        {q.options.map((opt, i) => (
                          <li
                            key={i}
                            className={
                              i === q.correct
                                ? "flex items-center gap-2 rounded-md bg-sukses-muda px-2 py-1 text-sukses"
                                : "flex items-center gap-2 px-2 py-1 text-tinta-2"
                            }
                          >
                            <span className="w-4 font-semibold">{LETTERS[i] ?? "?"}</span>
                            <span className="flex-1 break-words">{opt}</span>
                            {i === q.correct ? <Check aria-label="Kunci jawaban" className="size-4" weight="bold" /> : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-tinta-2">Esai, dinilai manual.</p>
                    )}
                    {q.errors.length ? (
                      <ul className="mt-2 grid gap-1 text-sm text-merah">
                        {q.errors.map((err) => (
                          <li key={err} className="flex items-start gap-1.5">
                            <Warning aria-hidden className="mt-0.5 size-4 shrink-0" /> {err}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <span className="angka shrink-0 text-sm text-tinta-2">{formatScore(q.points)} poin</span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending} disabled={!canSave}>
          Simpan sebagai kuis draf
        </SubmitButton>
        <p className="text-sm text-tinta-2">
          {canSave ? "Setelah disimpan, isi jadwal buka dan tutup lalu terbitkan dari halaman kuis." : "Perbaiki soal yang ditandai merah di kotak teks terlebih dahulu."}
        </p>
      </div>
    </form>
  );
}
