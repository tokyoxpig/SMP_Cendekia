import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { BackLink, Sheet } from "@/components/ui/misc";
import { QuizSettings } from "../quiz-settings";

export const metadata: Metadata = { title: "Buat kuis" };

export default async function NewQuizPage({ params }: PageProps<"/guru/kelas/[taId]/kuis/baru">) {
  await requireRole("guru");
  const { taId } = await params;
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/kuis`}>Daftar kuis</BackLink>
      <h2 className="font-display text-xl font-bold">Buat kuis</h2>
      <p className="max-w-[65ch] text-tinta-2">Atur judul dan waktu dulu. Setelah itu Anda menyusun soal, lalu menerbitkan kuis ke siswa. Setiap siswa hanya bisa mengerjakan sekali.</p>
      <Sheet className="max-w-2xl p-5 sm:p-6">
        <QuizSettings taId={taId} />
      </Sheet>
    </section>
  );
}
