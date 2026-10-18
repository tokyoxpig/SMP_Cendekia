import { Exam, Plus, Users, Timer } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";

const KUIS = [
  { judul: "Kuis Bab 1: Klasifikasi", buka: "20 Okt · 08:00", tutup: "24 Okt · 14:00", dikerjakan: 18, total: 28, status: "Berlangsung" },
  { judul: "Kuis Bab 2: Wujud Zat", buka: "1 Nov · 08:00", tutup: "5 Nov · 14:00", dikerjakan: 0, total: 28, status: "Dijadwalkan" },
  { judul: "Ulangan Harian", buka: "10 Okt · 08:00", tutup: "12 Okt · 14:00", dikerjakan: 28, total: 28, status: "Selesai" },
];

const TONE: Record<string, "stabilo" | "netral" | "sukses"> = {
  Berlangsung: "stabilo",
  Dijadwalkan: "netral",
  Selesai: "sukses",
};

export default function CanvasGuruKuis() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<Exam weight="fill" aria-hidden />}
        title="Kuis"
        description="Matematika VII-A · Bu Rina Sari"
        crumbs={[{ label: "Beranda", href: "/canvas/guru" }, { label: "Kuis" }]}
        actions={
          <Button>
            <Plus aria-hidden weight="bold" className="size-4" /> Buat kuis
          </Button>
        }
      />

      <div className="grid gap-3">
        {KUIS.map((k) => (
          <Sheet key={k.judul} className="grid gap-3 p-4 sm:flex sm:items-center sm:justify-between">
            <div className="grid min-w-0 gap-1">
              <p className="font-display font-bold text-tinta">{k.judul}</p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinta-2">
                <span className="flex items-center gap-1">
                  <Timer aria-hidden className="size-3.5" /> {k.buka} → {k.tutup}
                </span>
                <span className="flex items-center gap-1">
                  <Users aria-hidden className="size-3.5" /> {k.dikerjakan}/{k.total} mengerjakan
                </span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <StatusChip tone={TONE[k.status]}>{k.status}</StatusChip>
              <Button variant="kedua" size="sm">
                Buka
              </Button>
            </div>
          </Sheet>
        ))}
      </div>
    </div>
  );
}
