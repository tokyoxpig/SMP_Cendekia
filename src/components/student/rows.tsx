import { TabRow } from "@/components/subject";
import { Stabilo } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { describeDue, formatDateTime, formatScore, isUrgent } from "@/lib/format";
import type { QuizItem, TaskItem } from "@/lib/data/student";

// Chip status + keterangan singkat tugas/kuis siswa.
// Dipakai di daftar (TaskRow/QuizRow) dan di outline mapel per minggu.

export function taskChip(task: TaskItem) {
  switch (task.status) {
    case "dinilai":
      return <StatusChip tone="sukses">Nilai {formatScore(task.submission?.score)}</StatusChip>;
    case "dikumpulkan":
      return task.submission?.is_late ? <StatusChip tone="merah">Terlambat</StatusChip> : <StatusChip>Menunggu nilai</StatusChip>;
    case "terlewat":
      return <StatusChip tone="merah">{task.allow_late ? "Belum dikumpulkan" : "Terlewat"}</StatusChip>;
    default:
      return null;
  }
}

export function TaskDetail({ task, now }: { task: TaskItem; now: Date }) {
  const due = describeDue(task.due_at, now);
  const urgent = task.status === "belum" && isUrgent(task.due_at, now);
  return task.status === "belum" || task.status === "terlewat" ? (
    <>Tenggat {urgent ? <Stabilo>{due}</Stabilo> : due}</>
  ) : (
    <>Dikumpulkan {formatDateTime(task.submission!.submitted_at)}</>
  );
}

export function quizSummary(quiz: QuizItem) {
  switch (quiz.status) {
    case "selesai":
      return { chip: <StatusChip tone="sukses">Nilai {formatScore(quiz.score)}</StatusChip>, detail: "Sudah dikerjakan" };
    case "menunggu-nilai":
      return { chip: <StatusChip>Menunggu nilai esai</StatusChip>, detail: "Sudah dikerjakan" };
    case "berlangsung":
      return { chip: <StatusChip tone="stabilo">Sedang dikerjakan</StatusChip>, detail: `${quiz.duration_minutes} menit` };
    case "dijadwalkan":
      return { chip: <StatusChip>Belum dibuka</StatusChip>, detail: `Dibuka ${formatDateTime(quiz.opens_at!)}` };
    case "ditutup":
      return { chip: <StatusChip tone="merah">Terlewat</StatusChip>, detail: `Ditutup ${formatDateTime(quiz.closes_at!)}` };
    default:
      return {
        chip: <StatusChip tone="stabilo">Bisa dikerjakan</StatusChip>,
        detail: `${quiz.duration_minutes} menit${quiz.closes_at ? ` · tutup ${formatDateTime(quiz.closes_at)}` : ""}`,
      };
  }
}

export function TaskRow({ task, now, href, showCourse = true }: { task: TaskItem; now: Date; href?: string; showCourse?: boolean }) {
  return (
    <TabRow color={task.course.subject.color} href={href} aside={taskChip(task)}>
      <p className="font-medium">{task.title}</p>
      <p className="angka text-sm text-tinta-2">
        {showCourse ? `${task.course.subject.nama} · ` : ""}
        <TaskDetail task={task} now={now} />
      </p>
    </TabRow>
  );
}

export function QuizRow({ quiz, href, showCourse = true }: { quiz: QuizItem; href?: string; showCourse?: boolean }) {
  const { chip, detail } = quizSummary(quiz);
  return (
    <TabRow color={quiz.course.subject.color} href={href} aside={chip}>
      <p className="font-medium">{quiz.title}</p>
      <p className="angka text-sm text-tinta-2">
        {showCourse ? `${quiz.course.subject.nama} · ` : ""}
        {detail}
      </p>
    </TabRow>
  );
}
