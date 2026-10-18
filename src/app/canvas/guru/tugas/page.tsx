import { ClipboardText, Plus, Users, Clock } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";

const TUGAS = [
  { judul: "Latihan Soal Pecahan", tenggat: "22 Okt 2026", terkumpul: 12, total: 28, dinilai: 8 },
  { judul: "Rangkuman Bab 3", tenggat: "25 Okt 2026", terkumpul: 5, total: 28, dinilai: 0 },
  { judul: "Proyek Statistik", tenggat: "30 Okt 2026", terkumpul: 20, total: 28, dinilai: 20 },
];

export default function CanvasGuruTugas() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<ClipboardText weight="fill" aria-hidden />}
        title="Tugas"
        description="Matematika VII-A · Bu Rina Sari"
        crumbs={[{ label: "Beranda", href: "/canvas/guru" }, { label: "Tugas" }]}
        actions={
          <Button>
            <Plus aria-hidden weight="bold" className="size-4" /> Buat tugas
          </Button>
        }
      />

      <div className="grid gap-3">
        {TUGAS.map((t) => {
          const persen = Math.round((t.terkumpul / t.total) * 100);
          return (
            <Sheet key={t.judul} className="grid gap-3 p-4 sm:flex sm:items-center sm:justify-between">
              <div className="grid min-w-0 gap-1">
                <p className="font-display font-bold text-tinta">{t.judul}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinta-2">
                  <span className="flex items-center gap-1">
                    <Clock aria-hidden className="size-3.5" /> Tenggat {t.tenggat}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users aria-hidden className="size-3.5" /> {t.terkumpul}/{t.total} terkumpul ({persen}%)
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {t.dinilai < t.terkumpul ? (
                  <StatusChip tone="stabilo">{t.terkumpul - t.dinilai} belum dinilai</StatusChip>
                ) : (
                  <StatusChip tone="sukses">Selesai dinilai</StatusChip>
                )}
                <Button variant="kedua" size="sm">
                  Buka
                </Button>
              </div>
            </Sheet>
          );
        })}
      </div>
    </div>
  );
}
