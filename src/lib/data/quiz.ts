import "server-only";
import { db } from "@/lib/auth/dal";
import type { QuizQuestion } from "@/lib/types";

// Soal kuis beserta kunci jawabannya, untuk guru pengampu. Kunci disimpan di
// tabel terpisah (quiz_answer_keys) yang hanya terbaca guru pengampu (T-06).
export async function getQuizQuestions(quizId: string): Promise<QuizQuestion[]> {
  const [questions, keys] = await db(async (tx) => {
    const questions = await tx.quiz_questions.findMany({ where: { quiz_id: quizId }, orderBy: [{ position: "asc" }, { created_at: "asc" }] });
    const keys = await tx.quiz_answer_keys.findMany({ where: { question_id: { in: questions.map((q) => q.id) } } });
    return [questions, keys] as const;
  });
  const keyOf = new Map(keys.map((k) => [k.question_id, k.correct_index]));
  return (questions as unknown as Omit<QuizQuestion, "correct_index">[]).map((q) => ({ ...q, correct_index: keyOf.get(q.id) ?? null }));
}

// Percobaan yang waktunya habis difinalkan sebelum dibaca, walau siswa menutup
// halamannya (US-09). Database membatasi ke percobaan yang boleh dilihat pengguna.
export async function finalizeExpiredAttempts() {
  await db((tx) => tx.$queryRaw`select public.finalize_expired_attempts()`);
}
