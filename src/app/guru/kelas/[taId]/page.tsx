import { redirect } from "next/navigation";

export default async function CourseIndex({ params }: PageProps<"/guru/kelas/[taId]">) {
  const { taId } = await params;
  redirect(`/guru/kelas/${taId}/minggu`);
}
