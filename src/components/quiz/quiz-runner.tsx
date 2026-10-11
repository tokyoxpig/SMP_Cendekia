"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CaretLeft, CaretRight, Flag, Timer, WarningCircle } from "@phosphor-icons/react";
import { saveQuizAnswer, submitQuiz } from "@/app/siswa/actions";
import { Textarea } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/cn";

export type PaperQuestion = {
  id: string;
  type: "pg" | "esai";
  prompt: string;
  options: string[] | null;
  option_order?: number[] | null; // urutan tampil (indeks asli) bila pilihan diacak
  points: number;
  choice_index: number | null;
  essay_text: string | null;
};

// Pratinjau guru: tidak ada yang disimpan; skor PG dihitung di peramban
export type QuizPreview = { backHref: string; keys: Record<string, number | null> };

type Answer = { choice: number | null; essay: string };
type SaveState = "idle" | "saving" | "saved" | "error";

const LETTERS = ["a", "b", "c", "d", "e", "f"];

function formatClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function QuizRunner({
  quizId,
  attemptId,
  title,
  deadlineAt,
  serverNow,
  questions,
  preview,
}: {
  quizId: string;
  attemptId: string;
  title: string;
  deadlineAt: string;
  serverNow: string;
  questions: PaperQuestion[];
  preview?: QuizPreview;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, { choice: q.choice_index, essay: q.essay_text ?? "" }])),
  );
  const [remaining, setRemaining] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();
  const submittedRef = useRef(false);
  const essayTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const answersRef = useRef(answers);
  const [submitted, setSubmitted] = useState(false);
  const [current, setCurrent] = useState(0);
  // Tanda ragu-ragu hanya untuk siswa sendiri, disimpan di peramban per pengerjaan
  const flagKey = `kuis-ragu-${attemptId}`;
  const [flags, setFlags] = useState<string[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(flagKey) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- baca sekali setelah mount agar render server & klien sama
      if (Array.isArray(saved) && saved.length) setFlags(saved);
    } catch {
      // abaikan: penyimpanan peramban tidak tersedia
    }
  }, [flagKey]);
  const { confirm, dialog } = useConfirm();
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const answeredCount = useMemo(
    () => questions.filter((q) => (q.type === "pg" ? answers[q.id]?.choice !== null && answers[q.id]?.choice !== undefined : answers[q.id]?.essay.trim())).length,
    [answers, questions],
  );

  const persist = useCallback(
    async (questionId: string, answer: Answer) => {
      if (preview) return;
      setSaveState("saving");
      const res = await saveQuizAnswer(attemptId, questionId, answer.choice, answer.essay || null);
      setSaveState(res.ok ? "saved" : "error");
    },
    [attemptId, preview],
  );

  const doSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    Object.values(essayTimers.current).forEach(clearTimeout);
    if (preview) return;
    const payload = questions.map((q) => ({
      question_id: q.id,
      choice_index: answersRef.current[q.id]?.choice ?? null,
      essay_text: answersRef.current[q.id]?.essay || null,
    }));
    startSubmit(async () => {
      const res = await submitQuiz(quizId, attemptId, payload);
      if (res?.error) {
        submittedRef.current = false;
        setSubmitted(false);
        setSubmitError(res.error);
      }
    });
  }, [attemptId, questions, quizId, preview]);

  // Waktu sisa dihitung dari jam server agar jam HP yang tidak tepat tidak berpengaruh
  useEffect(() => {
    const skew = new Date(serverNow).getTime() - Date.now();
    const deadline = new Date(deadlineAt).getTime();
    const tick = () => {
      const left = deadline - (Date.now() + skew);
      setRemaining(left);
      if (left <= 0) doSubmit();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadlineAt, serverNow, doSubmit]);

  // Peringatan bila siswa menutup halaman sebelum mengirim
  useEffect(() => {
    if (preview) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!submittedRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [preview]);

  const choose = (questionId: string, choice: number) => {
    const next = { ...answersRef.current[questionId], choice };
    answersRef.current = { ...answersRef.current, [questionId]: next };
    setAnswers(answersRef.current);
    void persist(questionId, next);
  };

  const typeEssay = (questionId: string, essay: string) => {
    const next = { ...answersRef.current[questionId], essay };
    answersRef.current = { ...answersRef.current, [questionId]: next };
    setAnswers(answersRef.current);
    clearTimeout(essayTimers.current[questionId]);
    essayTimers.current[questionId] = setTimeout(() => void persist(questionId, next), 1200);
  };

  const timeUp = remaining !== null && remaining <= 0;
  const lowTime = remaining !== null && remaining <= 5 * 60_000;
  const isDone = (item: PaperQuestion) =>
    item.type === "pg"
      ? answers[item.id]?.choice !== null && answers[item.id]?.choice !== undefined
      : Boolean(answers[item.id]?.essay.trim());
  const q = questions[current];
  const last = current === questions.length - 1;
  const locked = timeUp || isSubmitting;
  const isFlagged = flags.includes(q.id);

  const toggleFlag = (questionId: string) => {
    const next = flags.includes(questionId) ? flags.filter((id) => id !== questionId) : [...flags, questionId];
    setFlags(next);
    try {
      localStorage.setItem(flagKey, JSON.stringify(next));
    } catch {
      // penyimpanan peramban tidak tersedia: tanda ragu tetap berlaku selama halaman terbuka
    }
  };

  const askSubmit = async () => {
    const missing = questions.length - answeredCount;
    const doubtful = flags.length;
    const ok = await confirm({
      title: "Selesai dan kirim jawaban?",
      message: [
        missing ? `Masih ada ${missing} soal yang belum dijawab.` : "Semua soal sudah dijawab.",
        doubtful ? `${doubtful} soal masih kamu tandai ragu-ragu.` : null,
        "Setelah dikirim, jawaban tidak bisa diubah lagi.",
      ]
        .filter(Boolean)
        .join(" "),
      confirmLabel: "Kirim jawaban",
      cancelLabel: "Kembali mengerjakan",
    });
    if (ok) doSubmit();
  };

  const clock = (
    <p role="timer" aria-live="off" aria-label="Sisa waktu" className="angka flex items-center gap-2 font-display text-3xl font-extrabold">
      <Timer aria-hidden className="size-6 text-tinta-2" />
      <span className={cn(lowTime && !timeUp && "stabilo")}>{remaining === null ? "--:--" : formatClock(remaining)}</span>
    </p>
  );

  if (preview && submitted) {
    return <PreviewResult questions={questions} answers={answers} preview={preview} title={title} onRetry={() => location.reload()} />;
  }

  return (
    <div className="grid gap-5">
      {dialog}
      {preview ? (
        <p role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-kontrol bg-stabilo-muda px-4 py-3 text-sm">
          <span>
            <strong>Mode pratinjau.</strong> Beginilah tampilan kuis bagi siswa. Jawaban tidak disimpan.
          </span>
          <Link href={preview.backHref} className="font-semibold text-biru underline-offset-2 hover:underline">
            Kembali ke susun kuis
          </Link>
        </p>
      ) : null}
      <header className="grid gap-1">
        <p className="text-sm text-tinta-2">{preview ? "Pratinjau kuis" : "Mengerjakan kuis"}</p>
        <h1 className="font-display text-2xl font-extrabold">{title}</h1>
      </header>

      {/* Layar kecil: sisa waktu selalu terlihat di atas */}
      <div className="sticky top-28 z-20 flex items-center justify-between gap-3 rounded-panel border border-garis bg-lembar px-4 py-2 lg:hidden">
        {clock}
        <span className="angka text-sm text-tinta-2">
          Soal {current + 1}/{questions.length}
        </span>
      </div>

      {timeUp ? (
        <p role="alert" className="rounded-kontrol bg-stabilo-muda px-4 py-3">
          Waktu habis. Jawabanmu sedang dikirim...
        </p>
      ) : null}

      {/* Kolom soal dan panel navigasi sama tinggi; soal yang panjang boleh lebih tinggi */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label={`Soal ${current + 1}`} className="grid gap-3 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
          {/* Info soal, seperti kotak di kiri pada LMS kampus */}
          <aside className="flex flex-col gap-1 rounded-panel border border-garis bg-lembar-2 p-3 text-sm">
            <p className="font-display text-base font-bold">Soal {current + 1}</p>
            <p className="angka text-tinta-2">Poin {q.points}</p>
            <button
              type="button"
              onClick={() => toggleFlag(q.id)}
              aria-pressed={isFlagged}
              className={cn(
                "mt-2 inline-flex items-center gap-1.5 self-start rounded-kontrol border px-2 py-1.5 text-left text-[0.8125rem] transition-colors duration-150",
                isFlagged ? "border-stabilo bg-stabilo-muda font-semibold text-tinta" : "border-garis-kuat bg-lembar text-tinta-2 hover:text-tinta",
              )}
            >
              <Flag aria-hidden className="size-4 shrink-0" weight={isFlagged ? "fill" : "regular"} />
              {isFlagged ? "Ditandai ragu" : "Tandai ragu-ragu"}
            </button>
          </aside>

          <div className="flex flex-col gap-4 rounded-panel border border-biru/25 bg-biru-muda/50 p-4 sm:p-5">
            <p className="whitespace-pre-line text-[1.0625rem] leading-relaxed">{q.prompt}</p>
            {q.type === "pg" && q.options ? (
              <fieldset disabled={locked} className="grid gap-1">
                <legend className="mb-2 text-sm text-tinta-2">Pilih satu:</legend>
                {(q.option_order ?? q.options.map((_, i) => i)).map((i, pos) => {
                  // i = indeks asli (yang disimpan), pos = urutan tampil (huruf a, b, c...)
                  const opt = q.options![i];
                  const selected = answers[q.id]?.choice === i;
                  return (
                    <label
                      key={i}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-start gap-3 rounded-kontrol px-3 py-2 transition-colors duration-100",
                        selected ? "bg-lembar font-medium" : "hover:bg-lembar/70",
                      )}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={selected}
                        onChange={() => choose(q.id, i)}
                        className="mt-1 size-4 shrink-0 accent-(--biru)"
                      />
                      <span>
                        <span className="text-tinta-2">{LETTERS[pos]}. </span>
                        {opt}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            ) : (
              <div className="grid gap-1.5">
                <label htmlFor={`esai-${q.id}`} className="text-sm text-tinta-2">
                  Jawaban:
                </label>
                <Textarea
                  id={`esai-${q.id}`}
                  rows={6}
                  value={answers[q.id]?.essay ?? ""}
                  onChange={(e) => typeEssay(q.id, e.target.value)}
                  disabled={locked}
                  placeholder="Tulis jawabanmu di sini"
                  className="bg-lembar"
                />
              </div>
            )}

            {/* Tombol pindah soal menempel di dasar kotak soal */}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-biru/15 pt-4">
              <button type="button" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)} className={buttonClass("kedua")}>
                <CaretLeft aria-hidden /> Sebelumnya
              </button>
              {last ? (
                <button type="button" disabled={isSubmitting || submitted} onClick={askSubmit} className={buttonClass("utama")}>
                  {isSubmitting ? "Mengirim..." : "Selesai mengerjakan"}
                </button>
              ) : (
                <button type="button" onClick={() => setCurrent((c) => c + 1)} className={buttonClass("utama")}>
                  Berikutnya <CaretRight aria-hidden />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Navigasi kuis: waktu mundur, nomor soal, tombol selesai */}
        <aside aria-label="Navigasi kuis">
          <div className="grid gap-4 rounded-panel border border-garis bg-lembar p-4 lg:sticky lg:top-32">
            <div className="grid gap-1">
              <h2 className="font-display text-base font-bold">Navigasi kuis</h2>
              <p className="text-xs text-tinta-2">Sisa waktu</p>
              {clock}
            </div>
            <nav aria-label="Nomor soal" className="grid grid-cols-5 gap-1.5">
              {questions.map((item, i) => {
                const done = isDone(item);
                const flagged = flags.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrent(i)}
                    aria-current={i === current ? "step" : undefined}
                    aria-label={`Soal ${i + 1}, ${done ? "sudah dijawab" : "belum dijawab"}${flagged ? ", ditandai ragu" : ""}`}
                    className={cn(
                      "angka grid aspect-square place-items-center overflow-hidden rounded-md border text-sm font-medium transition-colors duration-100",
                      done ? "border-biru bg-biru text-on-biru" : "border-garis-kuat bg-lembar text-tinta hover:bg-lembar-2",
                      // Garis kuning di bawah nomor = ditandai ragu
                      flagged && "shadow-[inset_0_-5px_0_var(--stabilo)]",
                      i === current && "ring-2 ring-biru ring-offset-2 ring-offset-lembar",
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </nav>
            <div className="grid gap-1.5 text-sm text-tinta-2">
              <span className="angka">
                {answeredCount} dari {questions.length} dijawab
              </span>
              {flags.length ? (
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-1.5 w-5 rounded-full bg-stabilo" />
                  <span className="angka">{flags.length} ditandai ragu</span>
                </span>
              ) : null}
              {saveState === "error" ? (
                <span role="alert" className="inline-flex items-center gap-1.5 text-merah">
                  <WarningCircle aria-hidden className="size-4" /> Gagal menyimpan, periksa internet
                </span>
              ) : null}
            </div>
            <button type="button" disabled={isSubmitting || submitted} onClick={askSubmit} className={buttonClass("kedua", "md", "w-full")}>
              {isSubmitting ? "Mengirim..." : "Selesai mengerjakan"}
            </button>
            <p className="text-xs text-tinta-2">Kuis hanya bisa dikirim satu kali. Saat waktu habis, jawaban terkirim otomatis.</p>
          </div>
        </aside>
      </div>

      {submitError ? (
        <p role="alert" className="rounded-kontrol bg-merah-muda px-4 py-3 text-merah">
          {submitError}
        </p>
      ) : null}
    </div>
  );
}

// Ringkasan setelah guru menekan "Selesai" saat pratinjau
function PreviewResult({
  questions,
  answers,
  preview,
  title,
  onRetry,
}: {
  questions: PaperQuestion[];
  answers: Record<string, Answer>;
  preview: QuizPreview;
  title: string;
  onRetry: () => void;
}) {
  const pg = questions.filter((q) => q.type === "pg");
  const essays = questions.length - pg.length;
  const correct = pg.filter((q) => answers[q.id]?.choice != null && answers[q.id]?.choice === preview.keys[q.id]);
  const earned = correct.reduce((sum, q) => sum + Number(q.points), 0);
  const max = questions.reduce((sum, q) => sum + Number(q.points), 0);

  return (
    <div className="grid max-w-xl gap-5">
      <header className="grid gap-1">
        <p className="text-sm text-tinta-2">Pratinjau selesai</p>
        <h1 className="font-display text-2xl font-extrabold">{title}</h1>
      </header>
      <div className="grid gap-3 rounded-panel border border-garis bg-lembar p-5">
        <p className="angka">
          Pilihan ganda benar <strong>{correct.length}</strong> dari {pg.length} soal, {earned} dari {max} poin.
        </p>
        {essays ? <p className="text-sm text-tinta-2">{essays} soal esai tidak dihitung karena dinilai manual.</p> : null}
        <p className="text-sm text-tinta-2">Jawaban pratinjau tidak disimpan dan tidak masuk ke hasil kuis.</p>
        <div className="flex flex-wrap gap-2 border-t border-garis pt-4">
          <Link href={preview.backHref} className={buttonClass("utama")}>
            Kembali ke susun kuis
          </Link>
          <button type="button" onClick={onRetry} className={buttonClass("kedua")}>
            Coba lagi
          </button>
        </div>
      </div>
    </div>
  );
}
