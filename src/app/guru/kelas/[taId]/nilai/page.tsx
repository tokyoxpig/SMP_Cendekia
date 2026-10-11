import { redirect } from "next/navigation";

// Buku nilai kini ada di halaman Nilai (menu atas), dengan grafik dan perbandingan siswa
export default async function OldCourseGradesPage({ params }: PageProps<"/guru/kelas/[taId]/nilai">) {
  const { taId } = await params;
  redirect(`/guru/nilai?kelas=${taId}`);
}
