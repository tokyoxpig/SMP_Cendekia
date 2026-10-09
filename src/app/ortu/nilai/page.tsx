import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui/misc";
import { GradesView } from "@/components/student/grades-view";
import { ChildSwitcher, NoChild, resolveChild } from "../child";

export const metadata: Metadata = { title: "Nilai anak" };

export default async function ParentGradesPage({ searchParams }: PageProps<"/ortu/nilai">) {
  const viewer = await requireRole("ortu");
  const { children, child } = await resolveChild(viewer.id, await searchParams);
  return (
    <>
      <PageHeader title="Nilai" description={child ? `Nilai tugas dan kuis ${child.full_name}.` : undefined} />
      {child ? (
        <>
          <ChildSwitcher kids={children} activeId={child.id} basePath="/ortu/nilai" />
          <GradesView studentId={child.id} />
        </>
      ) : (
        <NoChild />
      )}
    </>
  );
}
