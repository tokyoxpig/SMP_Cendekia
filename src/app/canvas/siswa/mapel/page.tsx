import { BookBookmark } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { StatusChip } from "@/components/ui/status-chip";
import { CourseTile } from "@/components/canvas/course-tile";

const MAPEL = [
  { nama: "Matematika", kode: "MTK", guru: "Bu Rina Sari", progres: 75, tugas: 2 },
  { nama: "Ilmu Pengetahuan Alam", kode: "IPA", guru: "Pak Hendra", progres: 60, tugas: 1 },
  { nama: "Bahasa Indonesia", kode: "BIND", guru: "Bu Nur Aisyah", progres: 40, tugas: 3 },
  { nama: "Bahasa Inggris", kode: "BING", guru: "Mr. David", progres: 55, tugas: 0 },
  { nama: "Pendidikan Agama Islam", kode: "PAI", guru: "Ust. Salim", progres: 80, tugas: 1 },
  { nama: "Ilmu Pengetahuan Sosial", kode: "IPS", guru: "Bu Sari Dewi", progres: 35, tugas: 2 },
];

export default function CanvasSiswaMapel() {
  return (
    <div className="grid gap-6">
      <PageTitle
        icon={<BookBookmark weight="fill" aria-hidden />}
        title="Mata Pelajaran"
        description="Semua mata pelajaran yang kamu ikuti semester ini"
        crumbs={[{ label: "Beranda", href: "/canvas/siswa" }, { label: "Mapel" }]}
      />

      <Panel title={`${MAPEL.length} mata pelajaran`}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MAPEL.map((m, i) => (
            <CourseTile
              key={m.kode}
              index={i}
              nama={m.nama}
              kode={m.kode}
              guru={m.guru}
              href="/canvas/siswa/materi"
              meta={`${m.progres}% selesai`}
              aside={m.tugas ? <StatusChip tone="stabilo">{m.tugas} tugas</StatusChip> : null}
            />
          ))}
        </div>
      </Panel>
    </div>
  );
}
