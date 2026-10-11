import type { Metadata } from "next";
import { logActivity } from "@/lib/data/activity";
import { CalendarBlank } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { requireRole } from "@/lib/auth/dal";
import { getCourse, getCourseOutline, getCourseParticipants, touchCourse } from "@/lib/data/queries";
import { getStudentQuizzes, getStudentTasks } from "@/lib/data/student";
import { EmptyState } from "@/components/ui/misc";
import { CourseOutline, type OutlineEntry } from "@/components/course-outline";
import { CourseDrawer, type DrawerGroup, type DrawerItem } from "@/components/emas/course-drawer";
import { CourseHero, ParticipantList } from "@/components/course-hero";
import { quizSummary, taskChip, TaskDetail } from "@/components/student/rows";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Mapel" };

export default async function StudentCoursePage({ params, searchParams }: PageProps<"/siswa/mapel/[taId]">) {
  const viewer = await requireRole("siswa");
  const { taId } = await params;
  await logActivity("buka_mapel", taId);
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
    { key: "mapel", label: "Beranda mapel", href: base },
    { key: "peserta", label: `Peserta (${people.teachers.length + people.students.length})`, href: `${base}?bagian=peserta` },
  ];

  // Isi kelas di kiri (sama dengan halaman kelas guru): minggu lalu aktivitasnya
  const items: (DrawerItem & { sectionId: string | null })[] = [
    ...outline.materials.map((m) => ({ key: `m-${m.id}`, kind: "materi" as const, title: m.title, href: `/siswa/materi/${m.id}`, draft: false, sectionId: m.section_id })),
    ...outline.tasks.filter((t) => taskById.has(t.id)).map((t) => ({ key: `t-${t.id}`, kind: "tugas" as const, title: t.title, href: `/siswa/tugas/${t.id}`, draft: false, sectionId: t.section_id })),
    ...outline.quizzes.filter((q) => quizById.has(q.id)).map((q) => ({ key: `k-${q.id}`, kind: "kuis" as const, title: q.title, href: `/siswa/kuis/${q.id}`, draft: false, sectionId: q.section_id })),
  ];
  const known = new Set(outline.sections.map((s) => s.id));
  const general = items.filter((i) => !i.sectionId || !known.has(i.sectionId));
  const groups: DrawerGroup[] = [
    ...(general.length ? [{ id: "umum", title: "Umum", href: `${base}#minggu-umum`, draft: false, items: general }] : []),
    ...outline.sections.map((sec) => ({ id: sec.id, title: sec.title, href: `${base}#minggu-${sec.id}`, draft: false, items: items.filter((i) => i.sectionId === sec.id) })),
  ];

  return (
    <div data-spy-root className="grid grid-cols-1 gap-5 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      {/* Dibungkus agar daftar lipat (HP) dan kolom kiri (desktop) menjadi satu sel grid */}
      <div>
        <CourseDrawer groups={groups} />
      </div>
      {/* Tinggi minimal setinggi layar agar panel Isi kelas yang menempel tidak menimpa kaki halaman */}
      <div className="min-w-0 lg:min-h-[calc(100dvh-9.5rem)]">
        <div className="mb-4">
          <CourseHero
            course={course}
            crumbs={[{ href: "/siswa", label: "Beranda" }, { href: "/siswa/mapel", label: "Mata pelajaran" }, { label: `${course.subject.kode} · Kelas ${course.class.nama}` }]}
          />
        </div>

        <nav aria-label="Bagian mata pelajaran" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="flex min-w-max gap-1 border-b border-garis">
            {tabs.map((t) => (
              <Link
                key={t.key}
                href={t.href}
                aria-current={tab === t.key ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-11 items-center border-b-2 px-3.5 text-[0.9375rem] transition-colors duration-150",
                  tab === t.key ? "border-biru font-semibold text-biru" : "border-transparent text-tinta-2 hover:text-tinta",
                )}
              >
                {t.label}
              </Link>
            ))}
          </div>
        </nav>

        {tab === "peserta" ? (
          <ParticipantList teachers={people.teachers} students={people.students} />
        ) : outline.sections.length === 0 && entries.length === 0 ? (
          <EmptyState icon={<CalendarBlank />} title="Belum ada isi pelajaran">
            Guru belum membagikan materi, tugas, atau kuis untuk mata pelajaran ini.
          </EmptyState>
        ) : (
          <CourseOutline sections={outline.sections} entries={entries} />
        )}
      </div>
    </div>
  );
}
