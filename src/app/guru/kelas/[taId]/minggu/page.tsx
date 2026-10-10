import type { Metadata } from "next";
import { CalendarBlank, PencilSimple, Plus } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getCourseOutline } from "@/lib/data/queries";
import { EmptyState } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { FormMessage } from "@/components/ui/form-message";
import { CourseOutline, type OutlineEntry } from "@/components/course-outline";
import { CourseIndex } from "@/components/course-index";
import { moveSection } from "@/app/guru/actions";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Minggu" };

export default async function TeacherOutlinePage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/minggu">) {
  await requireRole("guru");
  const { taId } = await params;
  const sp = await searchParams;
  const { sections, materials, tasks, quizzes } = await getCourseOutline(taId);
  const base = `/guru/kelas/${taId}`;

  const entries: OutlineEntry[] = [
    ...materials.map((m) => ({
      key: `m-${m.id}`,
      kind: "materi" as const,
      sectionId: m.section_id,
      title: m.title,
      href: `${base}/materi/${m.id}`,
      meta: [formatDate(m.created_at), m.file_name ? "Berkas" : null, m.link_url ? "Tautan" : null].filter(Boolean).join(" · "),
      draft: !m.is_published,
    })),
    ...tasks.map((t) => ({
      key: `t-${t.id}`,
      kind: "tugas" as const,
      sectionId: t.section_id,
      title: t.title,
      href: `${base}/tugas/${t.id}`,
      meta: `Tenggat ${formatDateTime(t.due_at)}`,
      draft: !t.is_published,
    })),
    ...quizzes.map((q) => ({
      key: `k-${q.id}`,
      kind: "kuis" as const,
      sectionId: q.section_id,
      title: q.title,
      href: `${base}/kuis/${q.id}`,
      meta: `${q.duration_minutes} menit${q.closes_at ? ` · tutup ${formatDateTime(q.closes_at)}` : ""}`,
      draft: !q.is_published,
    })),
  ];

  const addButton = (
    <ButtonLink href={`${base}/minggu/baru`}>
      <Plus aria-hidden /> Tambah minggu
    </ButtonLink>
  );

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[60ch] text-tinta-2">
          {sections.length
            ? `${sections.length} minggu. Susun tujuan pembelajaran lalu taruh materi, tugas, dan kuis di minggunya.`
            : "Susun isi kelas per minggu agar siswa mudah mengikuti alur belajar."}
        </p>
        {addButton}
      </div>
      {sp.tersimpan ? <FormMessage className="mb-4" state={{ success: "Tersimpan." }} /> : null}

      {sections.length === 0 && entries.length === 0 ? (
        <EmptyState icon={<CalendarBlank />} title="Belum ada minggu" action={addButton}>
          Buat Minggu ke-1, tulis tujuan pembelajarannya, lalu tambahkan materi, tugas, atau kuis langsung dari minggu itu.
        </EmptyState>
      ) : (
        <div data-spy-root className="grid grid-cols-1 gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <CourseIndex sections={sections} entries={entries} hrefBase={`${base}/minggu`} />
        <CourseOutline
          sections={sections}
          entries={entries}
          sectionActions={(s, i) => (
            <>
              <ButtonLink href={`${base}/materi/baru?minggu=${s.id}`} variant="kedua" size="sm">
                <Plus aria-hidden /> Materi
              </ButtonLink>
              <ButtonLink href={`${base}/tugas/baru?minggu=${s.id}`} variant="kedua" size="sm">
                <Plus aria-hidden /> Tugas
              </ButtonLink>
              <ButtonLink href={`${base}/kuis/baru?minggu=${s.id}`} variant="kedua" size="sm">
                <Plus aria-hidden /> Kuis
              </ButtonLink>
              <span className="ml-auto flex items-center gap-1">
                {i > 0 ? (
                  <ActionForm
                    action={moveSection.bind(null, taId, s.id, "naik")}
                    hideMessage
                    className="contents"
                    submitLabel="Naikkan"
                    submitVariant="polos"
                    submitSize="sm"
                  />
                ) : null}
                {i < sections.length - 1 ? (
                  <ActionForm
                    action={moveSection.bind(null, taId, s.id, "turun")}
                    hideMessage
                    className="contents"
                    submitLabel="Turunkan"
                    submitVariant="polos"
                    submitSize="sm"
                  />
                ) : null}
                <ButtonLink href={`${base}/minggu/${s.id}`} variant="polos" size="sm">
                  <PencilSimple aria-hidden /> Ubah
                </ButtonLink>
              </span>
            </>
          )}
        />
        </div>
      )}
    </section>
  );
}
