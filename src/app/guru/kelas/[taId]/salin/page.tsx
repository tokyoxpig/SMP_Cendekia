import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, Copy } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { BackLink, EmptyState, SectionTitle } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { copyCourseContent } from "@/app/guru/actions";
import { formatDateTime } from "@/lib/format";
import { CopyChecklist, type CopySource } from "./copy-checklist";

export const metadata: Metadata = { title: "Salin konten" };

type HistoryRow = {
  id: string;
  class_nama: string;
  subject_kode: string;
  subject_nama: string;
  tahun_ajaran: string;
  periode: string;
  is_active: boolean;
};

export default async function CopyContentPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/salin">) {
  await requireRole("guru");
  const { taId } = await params;
  const { dari } = await searchParams;
  const base = `/guru/kelas/${taId}`;
  const data = await db((tx) => tx.$queryRaw<HistoryRow[]>`select * from public.my_teaching_history()`);
  const history = data.filter((r) => r.id !== taId);
  const source = typeof dari === "string" ? history.find((r) => r.id === dari) : undefined;

  // Langkah 2: pilih isi dari kelas sumber
  if (source) {
    let src: CopySource | null = null;
    let error = false;
    try {
      const [row] = await db((tx) => tx.$queryRaw<{ c: CopySource }[]>`select public.course_content_for_copy(${source.id}::uuid) as c`);
      src = row?.c ?? null;
    } catch {
      error = true;
    }
    const total = src ? src.sections.length + src.materials.length + src.tasks.length + src.quizzes.length : 0;
    return (
      <section className="grid grid-cols-1 gap-5">
        <BackLink href={`${base}/salin`}>Pilih kelas lain</BackLink>
        <header className="grid gap-1">
          <p className="text-sm text-tinta-2">Salin dari</p>
          <h2 className="font-display text-xl font-bold">
            {source.subject_nama} · Kelas {source.class_nama}
          </h2>
          <p className="text-sm text-tinta-2">
            Semester {source.periode} {source.tahun_ajaran}
          </p>
        </header>
        <ul className="grid max-w-[70ch] list-disc gap-1 pl-5 text-sm text-tinta-2">
          <li>Semua salinan berstatus draf, jadi belum terlihat siswa sampai Anda menampilkannya.</li>
          <li>Pengumpulan, nilai, dan presensi tidak ikut disalin. Tanggal tenggat dan jadwal kuis ikut disalin, jadi periksa lagi setelahnya.</li>
          <li>Item yang minggunya tidak dicentang akan masuk ke bagian Umum.</li>
        </ul>
        {error || !src ? (
          <p className="text-merah">Isi kelas sumber belum bisa dimuat.</p>
        ) : total === 0 ? (
          <EmptyState icon={<Copy />} title="Kelas ini masih kosong">
            Belum ada minggu, materi, tugas, atau kuis untuk disalin.
          </EmptyState>
        ) : (
          <CopyChecklist
            source={src}
            action={copyCourseContent.bind(null, taId, source.id)}
            dueLabels={Object.fromEntries(src.tasks.map((t) => [t.id, formatDateTime(t.due_at)]))}
          />
        )}
      </section>
    );
  }

  // Langkah 1: pilih kelas sumber, dikelompokkan per semester
  const semesters = [...new Map(history.map((r) => [`${r.periode} ${r.tahun_ajaran}`, r.is_active])).entries()];
  return (
    <section className="grid grid-cols-1 gap-5">
      <BackLink href={`${base}/minggu`}>Beranda kelas</BackLink>
      <header className="grid max-w-[65ch] gap-1">
        <h2 className="font-display text-xl font-bold">Salin konten dari kelas lain</h2>
        <p className="text-tinta-2">
          Pakai ulang minggu, materi, tugas, dan kuis dari kelas paralel atau semester sebelumnya. Pilih kelas sumbernya dulu.
        </p>
      </header>
      {history.length === 0 ? (
        <EmptyState icon={<Copy />} title="Belum ada kelas lain">
          Anda belum mengampu kelas lain yang bisa dijadikan sumber.
        </EmptyState>
      ) : (
        semesters.map(([label, active]) => (
          <div key={label} className="grid gap-2">
            <SectionTitle>
              <span className="flex items-center gap-2">
                Semester {label}
                {active ? <StatusChip tone="sukses">Aktif</StatusChip> : null}
              </span>
            </SectionTitle>
            <ul className="grid gap-2 sm:grid-cols-2">
              {history
                .filter((r) => `${r.periode} ${r.tahun_ajaran}` === label)
                .map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`${base}/salin?dari=${r.id}`}
                      className="flex items-center gap-3 rounded-panel border border-garis bg-lembar px-4 py-3.5 transition-colors duration-150 hover:border-garis-kuat hover:bg-lembar-2"
                    >
                      <span className="grid min-w-0 flex-1">
                        <span className="truncate font-semibold text-biru">{r.subject_nama}</span>
                        <span className="text-sm text-tinta-2">Kelas {r.class_nama}</span>
                      </span>
                      <CaretRight aria-hidden className="size-4 shrink-0 text-tinta-2" />
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
