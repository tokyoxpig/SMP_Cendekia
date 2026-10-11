import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { getCourse, getCourseOutline, touchCourse } from "@/lib/data/queries";
import { CourseTabs } from "@/components/course-tabs";
import { CourseHero } from "@/components/course-hero";
import { CourseDrawer, type DrawerGroup, type DrawerItem } from "@/components/emas/course-drawer";

// Materi, tugas, dan kuis dibuka dari Beranda kelas / Isi kelas, jadi tidak punya tab sendiri
const TABS = [
  { slug: "minggu", label: "Beranda kelas" },
  { slug: "penilaian", label: "Perlu dinilai" },
  { slug: "presensi", label: "Presensi" },
  { slug: "peserta", label: "Peserta" },
];

// Halaman kelas ala EMAS3: indeks kelas di kiri, breadcrumb + judul kuning, lalu tab
export default async function CourseLayout({ children, params }: LayoutProps<"/guru/kelas/[taId]">) {
  const viewer = await requireRole("guru");
  const { taId } = await params;
  const course = await getCourse(taId);
  if (course.teacher_id !== viewer.id) notFound();
  const [{ sections, materials, tasks, quizzes }] = await Promise.all([getCourseOutline(taId), touchCourse(taId)]);
  const base = `/guru/kelas/${taId}`;

  const items: (DrawerItem & { sectionId: string | null })[] = [
    ...materials.map((m) => ({ key: `m-${m.id}`, kind: "materi" as const, title: m.title, href: `${base}/materi/${m.id}`, draft: !m.is_published, sectionId: m.section_id })),
    ...tasks.map((t) => ({ key: `t-${t.id}`, kind: "tugas" as const, title: t.title, href: `${base}/tugas/${t.id}`, draft: !t.is_published, sectionId: t.section_id })),
    ...quizzes.map((q) => ({ key: `k-${q.id}`, kind: "kuis" as const, title: q.title, href: `${base}/kuis/${q.id}`, draft: !q.is_published, sectionId: q.section_id })),
  ];
  const known = new Set(sections.map((s) => s.id));
  const general = items.filter((i) => !i.sectionId || !known.has(i.sectionId));
  const groups: DrawerGroup[] = [
    ...(general.length ? [{ id: "umum", title: "Umum", href: `${base}/minggu#minggu-umum`, draft: false, items: general }] : []),
    ...sections.map((s) => ({
      id: s.id,
      title: s.title,
      href: `${base}/minggu#minggu-${s.id}`,
      draft: !s.is_published,
      items: items.filter((i) => i.sectionId === s.id),
    })),
  ];

  return (
    <div data-spy-root className="grid grid-cols-1 gap-5 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      {/* Dibungkus agar daftar lipat (HP) dan kolom kiri (desktop) menjadi satu sel grid */}
      <div>
        <CourseDrawer groups={groups} copyHref={`${base}/salin`} />
      </div>
      {/* Tinggi minimal setinggi layar agar panel Isi kelas yang menempel tidak menimpa kaki halaman */}
      <div className="min-w-0 lg:min-h-[calc(100dvh-9.5rem)]">
        <div className="mb-4">
          <CourseHero
            course={course}
            crumbs={[{ href: "/guru", label: "Beranda" }, { href: "/guru/kelas", label: "Kelas saya" }, { label: `${course.subject.kode} · Kelas ${course.class.nama}` }]}
          />
        </div>
        <CourseTabs base={base} tabs={TABS} />
        {children}
      </div>
    </div>
  );
}
