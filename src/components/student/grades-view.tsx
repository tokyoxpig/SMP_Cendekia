import Link from "next/link";
import { ChartBar } from "@phosphor-icons/react/dist/ssr";
import { getStudentGrades } from "@/lib/data/student";
import { EmptyState } from "@/components/ui/misc";
import { subjectStyle } from "@/components/subject";
import { formatScore } from "@/lib/format";

// Rekap nilai satu siswa per mapel + rincian tugas & kuis.
// Dipakai di halaman Siswa (nilai sendiri) dan Orang Tua (nilai anak).
export async function GradesView({ studentId, linkItems = false }: { studentId: string; linkItems?: boolean }) {
  const { perCourse } = await getStudentGrades(studentId);
  if (perCourse.length === 0) {
    return (
      <EmptyState icon={<ChartBar />} title="Belum ada nilai">
        Nilai muncul setelah guru menilai tugas atau kuis.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-3">
      {perCourse.map(({ course, recap, tasks, quizzes }) => (
        <details key={course.id} className="group overflow-hidden rounded-panel border border-garis bg-lembar">
          <summary
            className="tab-mapel flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 pl-5 pr-4 hover:bg-lembar-2 [&::-webkit-details-marker]:hidden"
            style={subjectStyle(course.subject.color)}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{course.subject.nama}</span>
              <span className="angka text-sm text-tinta-2">
                Tugas {formatScore(recap?.nilai_tugas)} · Kuis {formatScore(recap?.nilai_kuis)}
              </span>
            </span>
            <span className="grid justify-items-end leading-tight">
              <span className="angka font-display text-2xl font-extrabold">{formatScore(recap?.nilai_akhir)}</span>
              <span className="text-[0.75rem] text-tinta-2">nilai akhir</span>
            </span>
          </summary>
          <div className="border-t border-garis px-5 py-4 text-sm">
            {tasks.length === 0 && quizzes.length === 0 ? (
              <p className="text-tinta-2">Belum ada tugas atau kuis yang dinilai.</p>
            ) : (
              <ul className="grid gap-2">
                {tasks.map((t) => (
                  <li key={t.id} className="flex items-baseline gap-3">
                    <span className="w-12 shrink-0 text-tinta-2">Tugas</span>
                    {linkItems ? (
                      <Link href={`/siswa/tugas/${t.id}`} className="min-w-0 flex-1 hover:underline">
                        {t.title}
                      </Link>
                    ) : (
                      <span className="min-w-0 flex-1">{t.title}</span>
                    )}
                    {t.submission?.is_late ? <span className="text-merah">terlambat</span> : null}
                    <span className="angka font-semibold">{formatScore(t.submission?.score)}</span>
                  </li>
                ))}
                {quizzes.map((q) => (
                  <li key={q.id} className="flex items-baseline gap-3">
                    <span className="w-12 shrink-0 text-tinta-2">Kuis</span>
                    <span className="min-w-0 flex-1">{q.title}</span>
                    <span className="angka font-semibold">{formatScore(q.score)}</span>
                  </li>
                ))}
              </ul>
            )}
            {recap ? (
              <p className="mt-3 text-tinta-2">
                Nilai akhir = {recap.bobot_tugas}% tugas + {100 - recap.bobot_tugas}% kuis.
              </p>
            ) : null}
          </div>
        </details>
      ))}
    </div>
  );
}
