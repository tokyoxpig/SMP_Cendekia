"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CheckCircle, CloudArrowUp, WarningCircle } from "@phosphor-icons/react";
import { saveQuizAnswer, submitQuiz } from "@/app/siswa/actions";
import { Textarea } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export type PaperQuestion = {
  id: string;
  type: "pg" | "esai";
  prompt: string;
  options: string[] | null;
  points: number;
  choice_index: number | null;
  essay_text: string | null;
};

type Answer = { choice: number | null; essay: string };
type SaveState = "idle" | "saving" | "saved" | "error";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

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
}: {
  quizId: string;
  attemptId: string;
  title: string;
  deadlineAt: string;
  serverNow: string;
  questions: PaperQuestion[];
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
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const answeredCount = useMemo(
    () => questions.filter((q) => (q.type === "pg" ? answers[q.id]?.choice !== null && answers[q.id]?.choice !== undefined : answers[q.id]?.essay.trim())).length,
    [answers, questions],
  );

  const persist = useCallback(
    async (questionId: string, answer: Answer) => {
      setSaveState("saving");
      const res = await saveQuizAnswer(attemptId, questionId, answer.choice, answer.essay || null);
      setSaveState(res.ok ? "saved" : "error");
    },
    [attemptId],
  );

  const doSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    Object.values(essayTimers.current).forEach(clearTimeout);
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
  }, [attemptId, questions, quizId]);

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
    const warn = (event: BeforeUnloadEvent) => {
      if (!submittedRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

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

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      {/* Bilah atas: waktu sisa dan kemajuan, selalu terlihat */}
      <div className="sticky top-16 z-20 -mx-4 border-b border-garis bg-kertas/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:rounded-panel sm:border lg:top-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">{title}</h1>
          <p
            role="timer"
            aria-live="off"
            aria-label="Sisa waktu"
            className={cn("angka font-display text-2xl font-extrabold", lowTime && !timeUp && "stabilo")}
          >
            {remaining === null ? "--:--" : formatClock(remaining)}
          </p>
        </div>
        <div className="mt-1 flex items-center justify-between gap-3 text-sm text-tinta-2">
          <span className="angka">
            {answeredCount} dari {questions.length} dijawab
          </span>
          <span aria-live="polite" className="inline-flex items-center gap-1.5">
            {saveState === "saving" ? (
              <>
                <CloudArrowUp aria-hidden className="size-4" /> Menyimpan...
              </>
            ) : saveState === "saved" ? (
              <>
                <CheckCircle aria-hidden className="size-4 text-sukses" /> Tersimpan
              </>
            ) : saveState === "error" ? (
              <span className="inline-flex items-center gap-1.5 text-merah">
                <WarningCircle aria-hidden className="size-4" /> Gagal menyimpan, periksa internet
              </span>
            ) : null}
          </span>
        </div>
        {/* Lompat ke nomor soal */}
        <nav aria-label="Nomor soal" className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {questions.map((q, i) => {
            const done = q.type === "pg" ? answers[q.id]?.choice !== null && answers[q.id]?.choice !== undefined : Boolean(answers[q.id]?.essay.trim());
            return (
              <a
                key={q.id}
                href={`#soal-${i + 1}`}
                className={cn(
                  "angka grid size-9 shrink-0 place-items-center rounded-md border text-sm",
                  done ? "border-biru bg-biru text-on-biru" : "border-garis-kuat bg-lembar text-tinta-2",
                )}
                aria-label={`Soal ${i + 1}${done ? ", sudah dijawab" : ""}`}
              >
                {i + 1}
              </a>
            );
          })}
        </nav>
      </div>

      {timeUp ? (
        <p role="alert" className="rounded-kontrol bg-stabilo-muda px-4 py-3">
          Waktu habis. Jawabanmu sedang dikirim...
        </p>
      ) : null}

      <ol className="grid gap-4">
        {questions.map((q, index) => (
          <li key={q.id} id={`soal-${index + 1}`} className="scroll-mt-48 rounded-panel border border-garis bg-lembar p-4 sm:p-5">
            <div className="mb-3 flex items-start gap-3">
              <span className="angka font-display text-lg font-bold text-tinta-2">{index + 1}.</span>
              <p className="flex-1 whitespace-pre-line pt-0.5 text-[1.0625rem] leading-relaxed">{q.prompt}</p>
              <span className="angka shrink-0 pt-1 text-sm text-tinta-2">{q.points} poin</span>
            </div>
            {q.type === "pg" && q.options ? (
              <fieldset disabled={timeUp || isSubmitting} className="grid gap-2">
                <legend className="sr-only">Pilihan jawaban soal {index + 1}</legend>
                {q.options.map((opt, i) => {
                  const selected = answers[q.id]?.choice === i;
                  return (
                    <label
                      key={i}
                      className={cn(
                        "flex min-h-12 cursor-pointer items-start gap-3 rounded-kontrol border px-3 py-2.5 transition-colors duration-100",
                        selected ? "border-biru bg-biru-muda" : "border-garis-kuat hover:border-tinta-2",
                      )}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={selected}
                        onChange={() => choose(q.id, i)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold",
                          selected ? "border-biru bg-biru text-on-biru" : "border-garis-kuat text-tinta-2",
                        )}
                      >
                        {LETTERS[i]}
                      </span>
                      <span className="pt-0.5">{opt}</span>
                    </label>
                  );
                })}
              </fieldset>
            ) : (
              <div className="grid gap-1.5">
                <label htmlFor={`esai-${q.id}`} className="sr-only">
                  Jawaban soal {index + 1}
                </label>
                <Textarea
                  id={`esai-${q.id}`}
                  rows={5}
                  value={answers[q.id]?.essay ?? ""}
                  onChange={(e) => typeEssay(q.id, e.target.value)}
                  disabled={timeUp || isSubmitting}
                  placeholder="Tulis jawabanmu di sini"
                />
              </div>
            )}
          </li>
        ))}
      </ol>

      {submitError ? (
        <p role="alert" className="rounded-kontrol bg-merah-muda px-4 py-3 text-merah">
          {submitError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 pb-4">
        <button
          type="button"
          disabled={isSubmitting || submitted}
          onClick={() => {
            const missing = questions.length - answeredCount;
            const message = missing
              ? `Masih ada ${missing} soal yang belum dijawab. Kirim sekarang?`
              : "Kirim jawaban sekarang? Setelah dikirim, jawaban tidak bisa diubah.";
            if (window.confirm(message)) doSubmit();
          }}
          className={buttonClass("utama")}
        >
          {isSubmitting ? "Mengirim..." : "Kirim jawaban"}
        </button>
        <p className="text-sm text-tinta-2">Kuis hanya bisa dikirim satu kali.</p>
      </div>
    </div>
  );
}
