import type { Metadata } from "next";
import { ChalkboardTeacher, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester, getCourses } from "@/lib/data/queries";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { CourseCard, CourseGrid } from "@/components/course-card";

export const metadata: Metadata = { title: "Kelas saya" };

export default async function TeacherClassesPage() {
  const viewer = await requireRole("guru");
  const [courses, semester] = await Promise.all([getCourses(), getActiveSemester()]);
  const mine = courses.filter((c) => c.teacher_id === viewer.id);

  const supabase = await createClient();
  const classIds = [...new Set(mine.map((c) => c.class.id))];
  const { data: members } = classIds.length
    ? await supabase.from("class_students").select("class_id").in("class_id", classIds)
    : { data: [] as { class_id: string }[] };
  const count = new Map<string, number>();
  for (const m of members ?? []) count.set(m.class_id, (count.get(m.class_id) ?? 0) + 1);

  return (
    <>
      <PageHeader
        title="Kelas saya"
        description={semester ? `Kelas dan mata pelajaran yang Anda ampu di semester ${semester.periode} ${semester.tahun_ajaran}.` : undefined}
      />
      {mine.length === 0 ? (
        <EmptyState icon={<ChalkboardTeacher />} title="Belum ada kelas yang diampu">
          Admin sekolah menetapkan guru pengampu untuk setiap kelas. Hubungi Tata Usaha bila kelas Anda belum muncul.
        </EmptyState>
      ) : (
        <CourseGrid>
          {mine.map((c) => (
            <CourseCard
              key={c.id}
              course={c}
              href={`/guru/kelas/${c.id}/minggu`}
              tag={c.class.nama}
              meta={
                <span className="inline-flex items-center gap-1.5">
                  <UsersThree aria-hidden className="size-5 shrink-0" />
                  Kelas {c.class.nama} · <span className="angka">{count.get(c.class.id) ?? 0}</span> siswa
                </span>
              }
            />
          ))}
        </CourseGrid>
      )}
    </>
  );
}
