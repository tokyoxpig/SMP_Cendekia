import Link from "next/link";
import { ClipboardText, Exam } from "@phosphor-icons/react/dist/ssr";
import { buttonClass } from "@/components/ui/button";
import { Stabilo } from "@/components/ui/misc";
import { formatTime, isUrgent, TIME_ZONE } from "@/lib/format";
import type { QuizItem, TaskItem } from "@/lib/data/student";
import { cn } from "@/lib/cn";

// Linimasa tenggat ala LMS kampus (dipakai beranda siswa dan guru): tiap aktivitas tampil sebagai judul,
// tanggal tenggat, lalu baris jam · ikon · mapel · tombol aksi.
// Warna netral; satu-satunya sorotan adalah stabilo pada jam yang mendesak.

export type TimelineEntry = {
  key: string;
  kind: "tugas" | "kuis";
  title: string;
  courseName: string;
  at: string | null;
  href: string;
  action: string;
  late?: boolean;
  note?: string; // keterangan tambahan setelah nama mapel (beranda guru: jumlah pengumpulan)
};
type Entry = TimelineEntry;

export function buildTimeline(tasks: TaskItem[], quizzes: QuizItem[]): Entry[] {
  return [
    ...tasks.map((t) => ({
      key: `t-${t.id}`,
      kind: "tugas" as const,
      title: t.title,
      courseName: t.course.subject.nama,
      at: t.due_at,
      href: `/siswa/tugas/${t.id}`,
      action: "Kumpulkan tugas",
      late: t.status === "terlewat",
    })),
    ...quizzes.map((q) => ({
      key: `k-${q.id}`,
      kind: "kuis" as const,
      title: q.title,
      courseName: q.course.subject.nama,
      at: q.closes_at,
      href: `/siswa/kuis/${q.id}`,
      action: q.status === "berlangsung" ? "Lanjutkan kuis" : "Kerjakan kuis",
    })),
  ];
}

const fullDate = new Intl.DateTimeFormat("id-ID", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function Timeline({ entries, now }: { entries: Entry[]; now: Date }) {
  // Lewat tenggat paling atas, lalu urut tenggat terdekat, yang tanpa batas waktu terakhir
  const sorted = [
    ...entries.filter((e) => e.late),
    ...entries.filter((e) => !e.late && e.at).sort((a, b) => a.at!.localeCompare(b.at!)),
    ...entries.filter((e) => !e.late && !e.at),
  ];
  return (
    <ul className="divide-y divide-garis border-y border-garis">
      {sorted.map((e) => (
        <Item key={e.key} entry={e} now={now} />
      ))}
    </ul>
  );
}

// Satu aktivitas: judul, tanggal, lalu baris jam · ikon · mapel · tombol
function Item({ entry: e, now }: { entry: Entry; now: Date }) {
  const Icon = e.kind === "tugas" ? ClipboardText : Exam;
  const time = e.at ? formatTime(e.at) : "–";
  return (
    <li className="grid gap-1.5 py-4">
      <Link href={e.href} className="justify-self-start font-semibold text-tinta hover:text-biru hover:underline">
        {e.title}
      </Link>
      <p className={cn("text-[0.8125rem] font-semibold", e.late ? "text-merah" : "text-tinta")}>
        {e.at ? fullDate.format(new Date(e.at)) : "Tanpa batas waktu"}
        {e.late ? " · lewat tenggat" : null}
      </p>
      <div className="grid grid-cols-[3.25rem_2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[3.25rem_2rem_minmax(0,1fr)_auto]">
        <span className="angka text-sm text-tinta-2">
          {e.at && !e.late && isUrgent(e.at, now) ? <Stabilo>{time}</Stabilo> : time}
        </span>
        <span aria-hidden className="grid size-8 place-items-center rounded-kontrol border border-garis text-tinta-2">
          <Icon className="size-[18px]" />
        </span>
        <span className="truncate text-sm font-medium text-tinta">
          {e.courseName}
          {e.note ? <span className="angka font-normal text-tinta-2"> · {e.note}</span> : null}
        </span>
        <Link
          href={e.href}
          tabIndex={-1}
          aria-hidden
          className={buttonClass("kedua", "sm", "col-span-3 col-start-1 w-full uppercase tracking-wide text-[0.75rem] sm:col-span-1 sm:col-start-4 sm:w-auto")}
        >
          {e.action}
        </Link>
      </div>
    </li>
  );
}
