import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { getCourse } from "@/lib/data/queries";
import { BackLink } from "@/components/ui/misc";
import { CourseTabs } from "@/components/course-tabs";
import { subjectStyle } from "@/components/subject";

const TABS = [
  { slug: "materi", label: "Materi" },
  { slug: "tugas", label: "Tugas" },
  { slug: "kuis", label: "Kuis" },
  { slug: "presensi", label: "Presensi" },
  { slug: "nilai", label: "Nilai" },
];

export default async function CourseLayout({ children, params }: LayoutProps<"/guru/kelas/[taId]">) {
  const viewer = await requireRole("guru");
  const { taId } = await params;
  const course = await getCourse(taId);
  if (course.teacher_id !== viewer.id) notFound();

  return (
    <>
      <header className="mb-4 grid gap-3">
        <BackLink href="/guru/kelas">Kelas saya</BackLink>
        <div className="tab-mapel pl-4" style={subjectStyle(course.subject.color)}>
          <h1 className="font-display text-2xl font-extrabold sm:text-[1.75rem]">{course.subject.nama}</h1>
          <p className="text-tinta-2">Kelas {course.class.nama}</p>
        </div>
      </header>
      <CourseTabs base={`/guru/kelas/${taId}`} tabs={TABS} />
      {children}
    </>
  );
}
