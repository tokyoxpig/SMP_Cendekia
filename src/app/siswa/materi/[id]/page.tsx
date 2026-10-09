import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getCourse } from "@/lib/data/queries";
import { BackLink } from "@/components/ui/misc";
import { AttachmentLinks } from "@/components/attachment-links";
import { subjectStyle } from "@/components/subject";
import { formatDate } from "@/lib/format";
import type { Material } from "@/lib/types";

export const metadata: Metadata = { title: "Materi" };

export default async function StudentMaterialPage({ params }: PageProps<"/siswa/materi/[id]">) {
  await requireRole("siswa");
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("materials").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const material = data as Material;
  const course = await getCourse(material.ta_id);

  return (
    <article className="grid max-w-3xl gap-5">
      <BackLink href={`/siswa/mapel/${course.id}`}>{course.subject.nama}</BackLink>
      <header className="tab-mapel grid gap-1 pl-4" style={subjectStyle(course.subject.color)}>
        <h1 className="font-display text-2xl font-extrabold">{material.title}</h1>
        <p className="angka text-tinta-2">
          {course.teacherName ?? "Guru"} · {formatDate(material.created_at)}
        </p>
      </header>
      {material.body ? <div className="max-w-[68ch] whitespace-pre-line leading-relaxed">{material.body}</div> : null}
      <AttachmentLinks bucket="materi" path={material.file_path} name={material.file_name} size={material.file_size} link={material.link_url} />
    </article>
  );
}
