import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { getCourse, touchCourse } from "@/lib/data/queries";
import { BackLink } from "@/components/ui/misc";
import { CourseTabs } from "@/components/course-tabs";
import { CourseHero } from "@/components/course-hero";

const TABS = [
  { slug: "minggu", label: "Minggu" },
  { slug: "materi", label: "Materi" },
  { slug: "tugas", label: "Tugas" },
  { slug: "kuis", label: "Kuis" },
  { slug: "presensi", label: "Presensi" },
  { slug: "nilai", label: "Nilai" },
  { slug: "peserta", label: "Peserta" },
];

export default async function CourseLayout({ children, params }: LayoutProps<"/guru/kelas/[taId]">) {
  const viewer = await requireRole("guru");
  const { taId } = await params;
  const course = await getCourse(taId);
  if (course.teacher_id !== viewer.id) notFound();
  await touchCourse(taId);

  return (
    <>
      <div className="mb-4 grid gap-3">
        <BackLink href="/guru/kelas">Kelas saya</BackLink>
        <CourseHero course={course} chips={[course.subject.kode, `Kelas ${course.class.nama}`]} />
      </div>
      <CourseTabs base={`/guru/kelas/${taId}`} tabs={TABS} />
      {children}
    </>
  );
}
