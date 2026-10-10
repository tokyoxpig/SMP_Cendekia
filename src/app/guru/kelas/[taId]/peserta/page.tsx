import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { getCourseParticipants } from "@/lib/data/queries";
import { ParticipantList } from "@/components/course-hero";

export const metadata: Metadata = { title: "Peserta" };

export default async function TeacherParticipantsPage({ params }: PageProps<"/guru/kelas/[taId]/peserta">) {
  await requireRole("guru");
  const { taId } = await params;
  const { teachers, students } = await getCourseParticipants(taId);
  return <ParticipantList teachers={teachers} students={students} />;
}
