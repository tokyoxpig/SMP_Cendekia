import type { Metadata } from "next";
import { CalendarBlank } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { requireRole } from "@/lib/auth/dal";
import { getCourse, getCourseOutline, getCourseParticipants, touchCourse } from "@/lib/data/queries";
import { getStudentQuizzes, getStudentTasks } from "@/lib/data/student";
import { BackLink, EmptyState } from "@/components/ui/misc";
import { CourseOutline, type OutlineEntry } from "@/components/course-outline";
import { CourseIndex } from "@/components/course-index";
import { CourseHero, ParticipantList } from "@/components/course-hero";
import { quizSummary, taskChip, TaskDetail } from "@/components/student/rows";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Mapel" };

export default async function StudentCoursePage({ params, searchParams }: PageProps<"/siswa/mapel/[taId]">) {
  const viewer = await requireRole("siswa");
  const { taId } = await params;
  const tab = (await searchParams).bagian === "peserta" ? "peserta" : "mapel";
  await touchCourse(taId);
  const [course, outline, tasks, quizzes, people] = await Promise.all([
    getCourse(taId),
    getCourseOutline(taId),
    getStudentTasks(viewer.id),
    getStudentQuizzes(viewer.id),
    getCourseParticipants(taId),
  ]);
  const base = `/siswa/mapel/${taId}`;
  const now = new Date();
  const taskById = new Map(tasks.filter((t) => t.ta_id === taId).map((t) => [t.id, t]));
  const quizById = new Map(quizzes.filter((q) => q.ta_id === taId).map((q) => [q.id, q]));

  const entries: OutlineEntry[] = [
    ...outline.materials.map((m) => {
      // Satu berkas ATAU satu tautan: langsung dibuka di tab baru.
      // Berkas + tautan sekaligus, atau hanya teks: tetap ke halaman materi.
      const direct = Boolean(m.file_name) !== Boolean(m.link_url);
      const kind = m.file_name ? (m.file_name.split(".").pop() ?? "berkas").toUpperCase() : m.link_url ? "Tautan" : null;
      return {
        key: `m-${m.id}`,
        kind: "materi" as const,
        sectionId: m.section_id,
        title: m.title,
        href: direct ? `/siswa/materi/${m.id}/buka` : `/siswa/materi/${m.id}`,
        newTab: direct,
        meta: [formatDate(m.created_at), direct ? `${kind} · buka di tab baru` : m.file_name && m.link_url ? "Berkas · Tautan" : null]
          .filter(Boolean)
          .join(" · "),
        note: m.body,
      };
    }),
    ...outline.tasks.flatMap((row) => {
      const t = taskById.get(row.id);
      if (!t) return [];
      return [{
        key: `t-${t.id}`,
        kind: "tugas" as const,
        sectionId: row.section_id,
        title: t.title,
        href: `/siswa/tugas/${t.id}`,
        meta: <TaskDetail task={t} now={now} />,
        chip: taskChip(t),
      }];
    }),
    ...outline.quizzes.flatMap((row) => {
      const q = quizById.get(row.id);
      if (!q) return [];
      const { chip, detail } = quizSummary(q);
      return [{ key: `k-${q.id}`, kind: "kuis" as const, sectionId: row.section_id, title: q.title, href: `/siswa/kuis/${q.id}`, meta: detail, chip }];
    }),
  ];

  const tabs = [
    { key: "mapel", label: "Mapel", href: base },
    { key: "peserta", label: `Peserta (${people.teachers.length + people.students.length})`, href: `${base}?bagian=peserta` },
  ];

  return (
    <div className="grid grid-cols-1 gap-5">
      <BackLink href="/siswa/mapel">Mata pelajaran</BackLink>
      <CourseHero course={course} chips={[course.subject.kode, `Kelas ${course.class.nama}`]} />

      <nav aria-label="Bagian mata pelajaran" className="flex gap-1 border-b border-garis">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={tab === t.key ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center border-b-[3px] px-3.5",
              tab === t.key ? "border-biru font-semibold text-biru" : "border-transparent text-tinta-2 hover:text-tinta",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "peserta" ? (
        <ParticipantList teachers={people.teachers} students={people.students} />
      ) : outline.sections.length === 0 && entries.length === 0 ? (
        <EmptyState icon={<CalendarBlank />} title="Belum ada isi pelajaran">
          Guru belum membagikan materi, tugas, atau kuis untuk mata pelajaran ini.
        </EmptyState>
      ) : (
        <div data-spy-root className="grid grid-cols-1 gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <CourseIndex sections={outline.sections} entries={entries} hrefBase={base} />
          <CourseOutline sections={outline.sections} entries={entries} />
        </div>
      )}
    </div>
  );
}
