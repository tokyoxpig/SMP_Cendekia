import type { Metadata } from "next";
import Link from "next/link";
import { CalendarBlank, Eye, EyeSlash, PencilSimple, Plus } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getClassRoster, getCourse, getCourseOutline } from "@/lib/data/queries";
import { getOutlineStats } from "@/lib/data/teacher";
import { EmptyState } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { FormMessage } from "@/components/ui/form-message";
import { StatusChip } from "@/components/ui/status-chip";
import { CourseOutline, type OutlineEntry } from "@/components/course-outline";
import { moveSection, setItemPublished } from "@/app/guru/actions";
import { formatDate, formatDateTime } from "@/lib/format";
import { ActivityChooser } from "./activity-chooser";
import { ItemMenu } from "./item-menu";

export const metadata: Metadata = { title: "Beranda kelas" };

export default async function TeacherOutlinePage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/minggu">) {
  await requireRole("guru");
  const { taId } = await params;
  const sp = await searchParams;
  const [course, outline] = await Promise.all([getCourse(taId), getCourseOutline(taId)]);
  const { sections, materials, tasks, quizzes } = outline;
  const [roster, stats] = await Promise.all([
    getClassRoster(course.class.id),
    getOutlineStats(
      tasks.map((t) => t.id),
      quizzes.map((q) => q.id),
    ),
  ]);
  const base = `/guru/kelas/${taId}`;
  const studentCount = roster.length;

  const pendingChip = (n: number, label: string) => (n ? <StatusChip tone="stabilo">{`${n} ${label}`}</StatusChip> : null);

  const entries: OutlineEntry[] = [
    ...materials.map((m) => ({
      key: `m-${m.id}`,
      id: m.id,
      kind: "materi" as const,
      sectionId: m.section_id,
      title: m.title,
      href: `${base}/materi/${m.id}`,
      meta: [formatDate(m.created_at), m.file_name ? "Berkas" : null, m.link_url ? "Tautan" : null].filter(Boolean).join(" · "),
      draft: !m.is_published,
    })),
    ...tasks.map((t) => {
      const s = stats.tasks.get(t.id) ?? { done: 0, pending: 0 };
      return {
        key: `t-${t.id}`,
        id: t.id,
        kind: "tugas" as const,
        sectionId: t.section_id,
        title: t.title,
        href: `${base}/tugas/${t.id}`,
        meta: `Tenggat ${formatDateTime(t.due_at)} · ${s.done}/${studentCount} mengumpulkan`,
        chip: pendingChip(s.pending, "perlu dinilai"),
        draft: !t.is_published,
      };
    }),
    ...quizzes.map((q) => {
      const s = stats.quizzes.get(q.id) ?? { done: 0, pending: 0 };
      return {
        key: `k-${q.id}`,
        id: q.id,
        kind: "kuis" as const,
        sectionId: q.section_id,
        title: q.title,
        href: `${base}/kuis/${q.id}`,
        meta: `${q.duration_minutes} menit${q.closes_at ? ` · tutup ${formatDateTime(q.closes_at)}` : ""} · ${s.done}/${studentCount} mengerjakan`,
        chip: pendingChip(s.pending, "esai belum dinilai"),
        draft: !q.is_published,
      };
    }),
  ];

  const editHref = (e: OutlineEntry) =>
    e.kind === "tugas" ? `${base}/tugas/${e.id}/ubah` : e.kind === "kuis" ? `${base}/kuis/${e.id}` : `${base}/materi/${e.id}`;

  const addSectionButton = (
    <ButtonLink href={`${base}/minggu/baru`}>
      <Plus aria-hidden /> Tambah minggu
    </ButtonLink>
  );

  return (
    <section className="grid gap-5">
      {sp.tersimpan ? <FormMessage state={{ success: "Tersimpan." }} /> : null}
      {sp.tersalin ? (
        <FormMessage
          state={{
            success: `${sp.tersalin} isi tersalin sebagai draf. Periksa tanggal dan tenggatnya, lalu tampilkan ke siswa lewat menu kelola.`,
          }}
        />
      ) : null}


      {sections.length === 0 && entries.length === 0 ? (
        <EmptyState icon={<CalendarBlank />} title="Belum ada minggu" action={addSectionButton}>
          Buat Minggu ke-1, tulis tujuan pembelajarannya, lalu tambahkan materi, tugas, atau kuis langsung dari minggu itu. Bisa juga{" "}
          <Link href={`${base}/salin`} className="font-medium text-(--emas-tautan) underline-offset-2 hover:underline">
            salin isi dari kelas lain
          </Link>{" "}
          yang Anda ampu.
        </EmptyState>
      ) : (
        <CourseOutline
            sections={sections}
            entries={entries}
            emptySectionText="Belum ada aktivitas. Tekan Tambah aktivitas."
            entryActions={(e) =>
                    e.id ? (
                      <ItemMenu
                        taId={taId}
                        kind={e.kind}
                        id={e.id}
                        title={e.title}
                        editHref={editHref(e)}
                        published={!e.draft}
                        sectionId={e.sectionId}
                        sections={sections}
                      />
                    ) : null
            }
            sectionActions={(s, i) => (
                    <>
                      <ActivityChooser base={base} sectionId={s.id} sectionTitle={s.title} />
                      <span className="ml-auto flex flex-wrap items-center gap-1">
                        <ActionForm toast
                          action={setItemPublished.bind(null, taId, "minggu", s.id, !s.is_published)}
                          hideMessage
                          className="contents"
                        >
                          <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-kontrol px-3 text-sm text-tinta-2 hover:bg-lembar-2 hover:text-tinta md:min-h-9">
                            {s.is_published ? <EyeSlash aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
                            {s.is_published ? "Sembunyikan" : "Tampilkan"}
                          </button>
                        </ActionForm>
                        {i > 0 ? (
                          <ActionForm toast
                            action={moveSection.bind(null, taId, s.id, "naik")}
                            hideMessage
                            className="contents"
                            submitLabel="Naikkan"
                            submitVariant="polos"
                            submitSize="sm"
                          />
                        ) : null}
                        {i < sections.length - 1 ? (
                          <ActionForm toast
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
                  )
            }
          />
      )}
      {sections.length || entries.length ? (
        <Link
          href={`${base}/minggu/baru`}
          className="flex min-h-12 items-center justify-center gap-2 rounded-md border border-dashed border-garis-kuat text-sm font-medium text-tinta-2 transition-colors duration-150 hover:border-(--emas-kuning-tekan) hover:bg-lembar hover:text-tinta"
        >
          <Plus aria-hidden className="size-4" /> Tambah minggu
        </Link>
      ) : null}
    </section>
  );
}
