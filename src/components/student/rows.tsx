import { TabRow } from "@/components/subject";
import { Stabilo } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { describeDue, formatDateTime, formatScore, isUrgent } from "@/lib/format";
import type { QuizItem, TaskItem } from "@/lib/data/student";

export function TaskRow({ task, now, href, showCourse = true }: { task: TaskItem; now: Date; href?: string; showCourse?: boolean }) {
  const due = describeDue(task.due_at, now);
  const urgent = task.status === "belum" && isUrgent(task.due_at, now);
  let chip;
  switch (task.status) {
    case "dinilai":
      chip = <StatusChip tone="sukses">Nilai {formatScore(task.submission?.score)}</StatusChip>;
      break;
    case "dikumpulkan":
      chip = task.submission?.is_late ? <StatusChip tone="merah">Terlambat</StatusChip> : <StatusChip>Menunggu nilai</StatusChip>;
      break;
    case "terlewat":
      chip = <StatusChip tone="merah">{task.allow_late ? "Belum dikumpulkan" : "Terlewat"}</StatusChip>;
      break;
    default:
      chip = null;
  }
  return (
    <TabRow color={task.course.subject.color} href={href} aside={chip}>
      <p className="font-medium">{task.title}</p>
      <p className="angka text-sm text-tinta-2">
        {showCourse ? `${task.course.subject.nama} · ` : ""}
        {task.status === "belum" || task.status === "terlewat" ? (
          <>Tenggat {urgent ? <Stabilo>{due}</Stabilo> : due}</>
        ) : (
          <>Dikumpulkan {formatDateTime(task.submission!.submitted_at)}</>
        )}
      </p>
    </TabRow>
  );
}

export function QuizRow({ quiz, href, showCourse = true }: { quiz: QuizItem; href?: string; showCourse?: boolean }) {
  let chip;
  let detail: string;
  switch (quiz.status) {
    case "selesai":
      chip = <StatusChip tone="sukses">Nilai {formatScore(quiz.score)}</StatusChip>;
      detail = "Sudah dikerjakan";
      break;
    case "menunggu-nilai":
      chip = <StatusChip>Menunggu nilai esai</StatusChip>;
      detail = "Sudah dikerjakan";
      break;
    case "berlangsung":
      chip = <StatusChip tone="stabilo">Sedang dikerjakan</StatusChip>;
      detail = `${quiz.duration_minutes} menit`;
      break;
    case "dijadwalkan":
      chip = <StatusChip>Belum dibuka</StatusChip>;
      detail = `Dibuka ${formatDateTime(quiz.opens_at!)}`;
      break;
    case "ditutup":
      chip = <StatusChip tone="merah">Terlewat</StatusChip>;
      detail = `Ditutup ${formatDateTime(quiz.closes_at!)}`;
      break;
    default:
      chip = <StatusChip tone="stabilo">Bisa dikerjakan</StatusChip>;
      detail = `${quiz.duration_minutes} menit${quiz.closes_at ? ` · tutup ${formatDateTime(quiz.closes_at)}` : ""}`;
  }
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
