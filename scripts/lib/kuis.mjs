// Menyimpan soal kuis beserta kunci jawabannya (tabel quiz_answer_keys) dalam satu
// transaksi: database memeriksa di akhir transaksi bahwa tiap soal pilihan ganda
// punya kunci. rows: [{ quiz_id, position, type, prompt, options?, correct_index?, points }]
// Mengembalikan baris soal ({ id, position, correct_index }) urut posisi.
export async function insertQuestions(db, rows) {
  const out = [];
  await db.query("begin");
  try {
    for (const r of rows) {
      const { rows: [q] } = await db.query(
        "insert into public.quiz_questions (quiz_id, position, type, prompt, options, points) values ($1, $2, $3, $4, $5, $6) returning id",
        [r.quiz_id, r.position, r.type, r.prompt, r.options ? JSON.stringify(r.options) : null, r.points],
      );
      if (r.type === "pg") await db.query("insert into public.quiz_answer_keys (question_id, correct_index) values ($1, $2)", [q.id, r.correct_index]);
      out.push({ id: q.id, position: r.position, correct_index: r.correct_index ?? null });
    }
    await db.query("commit");
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
  return out.sort((a, b) => a.position - b.position);
}
