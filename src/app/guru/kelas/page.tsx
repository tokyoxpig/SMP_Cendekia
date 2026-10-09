import type { Metadata } from "next";
import { ChalkboardTeacher } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester, getCourses } from "@/lib/data/queries";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { TabList, TabRow } from "@/components/subject";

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
        description={semester ? `Kelas dan mapel yang Anda ampu di semester ${semester.periode} ${semester.tahun_ajaran}.` : undefined}
      />
      {mine.length === 0 ? (
        <EmptyState icon={<ChalkboardTeacher />} title="Belum ada kelas yang diampu">
          Admin sekolah menetapkan guru pengampu untuk setiap kelas. Hubungi Tata Usaha bila kelas Anda belum muncul.
        </EmptyState>
      ) : (
        <TabList>
          {mine.map((c) => (
            <TabRow key={c.id} color={c.subject.color} href={`/guru/kelas/${c.id}/materi`}>
              <p className="font-medium">{c.subject.nama}</p>
              <p className="text-sm text-tinta-2">
                Kelas {c.class.nama} · <span className="angka">{count.get(c.class.id) ?? 0}</span> siswa
              </p>
            </TabRow>
          ))}
        </TabList>
      )}
    </>
  );
}
