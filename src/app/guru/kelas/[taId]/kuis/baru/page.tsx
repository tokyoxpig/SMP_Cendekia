import type { Metadata } from "next";
import Link from "next/link";
import { Exam } from "@phosphor-icons/react/dist/ssr";
import { EditorHeading } from "@/components/editor-layout";
import { requireRole } from "@/lib/auth/dal";
import { getSectionOptions } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { QuizSettings } from "../quiz-settings";

export const metadata: Metadata = { title: "Buat kuis" };

export default async function NewQuizPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/kuis/baru">) {
  await requireRole("guru");
  const { taId } = await params;
  const minggu = (await searchParams).minggu;
  const fromWeek = typeof minggu === "string" ? minggu : null;
  const sections = await getSectionOptions(taId);
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Beranda kelas</BackLink>
      <EditorHeading icon={<Exam weight="duotone" />} title="Kuis baru" note="Atur judul dan waktu dulu, lalu susun soal dan terbitkan. Setiap siswa hanya bisa mengerjakan sekali." />
      <p className="text-sm text-tinta-2">
        Soal sudah diketik di Word?{" "}
        <Link href={`/guru/kelas/${taId}/kuis/impor${fromWeek ? `?minggu=${fromWeek}` : ""}`} className="font-medium text-biru underline underline-offset-2">
          Impor soal sekaligus
        </Link>
      </p>
      <Sheet className="p-5 sm:p-6">
        <QuizSettings taId={taId} sections={sections} defaultSection={fromWeek} />
      </Sheet>
    </section>
  );
}
