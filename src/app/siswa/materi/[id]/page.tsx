import type { Metadata } from "next";
import { logActivity } from "@/lib/data/activity";
import { BookOpenText } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { notFound } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { getCourse } from "@/lib/data/queries";
import { AttachmentLinks } from "@/components/attachment-links";
import { formatDate } from "@/lib/format";
import type { Material } from "@/lib/types";

export const metadata: Metadata = { title: "Materi" };

export default async function StudentMaterialPage({ params }: PageProps<"/siswa/materi/[id]">) {
  await requireRole("siswa");
  const { id } = await params;
  await logActivity("buka_materi", id);
  const [data] = await db((tx) => tx.materials.findMany({ where: { id } }));
  if (!data) notFound();
  const material = data as Material;
  const [course, section] = await Promise.all([
    getCourse(material.ta_id),
    material.section_id
      ? db((tx) => tx.course_sections.findMany({ where: { id: material.section_id! }, select: { id: true, title: true } })).then((r) => r[0] ?? null)
      : Promise.resolve(null),
  ]);

  return (
    <article className="grid max-w-3xl gap-5">
      <PageTitle
        icon={<BookOpenText aria-hidden weight="fill" />}
        title={material.title}
        crumbs={[
          { href: "/siswa/mapel", label: "Mata pelajaran" },
          { href: `/siswa/mapel/${course.id}`, label: course.subject.nama },
          ...(section ? [{ href: `/siswa/mapel/${course.id}#minggu-${section.id}`, label: section.title }] : []),
          { label: "Materi" },
        ]}
        description={<span className="angka">{course.teacherName ?? "Guru"} · {formatDate(material.created_at)}</span>}
      />
      {material.body ? <div className="max-w-[68ch] whitespace-pre-line leading-relaxed">{material.body}</div> : null}
      <AttachmentLinks bucket="materi" path={material.file_path} name={material.file_name} size={material.file_size} link={material.link_url} />
    </article>
  );
}
