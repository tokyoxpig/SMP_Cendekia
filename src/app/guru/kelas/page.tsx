import type { Metadata } from "next";
import { ChalkboardTeacher, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { getTeacherQueue } from "@/lib/data/teacher";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { CourseCard, CourseGrid } from "@/components/course-card";
import { StatusChip } from "@/components/ui/status-chip";

export const metadata: Metadata = { title: "Kelas saya" };

// Sama dengan halaman Mapel siswa: judul, semester, lalu kartu kelas yang diampu
export default async function TeacherClassesPage() {
  const viewer = await requireRole("guru");
  const [{ courses, items }, semester] = await Promise.all([getTeacherQueue(viewer.id), getActiveSemester()]);

  const supabase = await createClient();
  const classIds = [...new Set(courses.map((c) => c.class.id))];
  const { data: members } = classIds.length
    ? await supabase.from("class_students").select("class_id").in("class_id", classIds)
    : { data: [] as { class_id: string }[] };
  const count = new Map<string, number>();
  for (const m of members ?? []) count.set(m.class_id, (count.get(m.class_id) ?? 0) + 1);
  const pending = new Map<string, number>();
  for (const i of items) pending.set(i.course.id, (pending.get(i.course.id) ?? 0) + i.pending);

  const sorted = [...courses].sort((a, b) => a.subject.nama.localeCompare(b.subject.nama, "id") || a.class.nama.localeCompare(b.class.nama, "id"));

  return (
    <>
      <PageHeader title="Kelas saya" description={semester ? `Semester ${semester.periode} ${semester.tahun_ajaran}` : undefined} />
      {sorted.length === 0 ? (
        <EmptyState icon={<ChalkboardTeacher />} title="Belum ada kelas yang diampu">
          Admin sekolah menetapkan guru pengampu untuk setiap kelas. Hubungi Tata Usaha bila kelas Anda belum muncul.
        </EmptyState>
      ) : (
        <CourseGrid>
          {sorted.map((c) => (
            <CourseCard
              key={c.id}
              variant="emas"
              course={c}
              href={`/guru/kelas/${c.id}/minggu`}
              tag={c.subject.kode}
              overlay={`Kelas ${c.class.nama}`}
              meta={
                <span className="inline-flex items-center gap-1.5">
                  <UsersThree aria-hidden className="size-4 shrink-0" />
                  <span className="angka">{count.get(c.class.id) ?? 0} siswa</span>
                </span>
              }
              aside={pending.get(c.id) ? <StatusChip tone="stabilo">{pending.get(c.id)} perlu dinilai</StatusChip> : null}
            />
          ))}
        </CourseGrid>
      )}
    </>
  );
}
