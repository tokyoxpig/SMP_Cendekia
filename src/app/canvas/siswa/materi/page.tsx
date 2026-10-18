import { BookOpenText, FilePdf, VideoCamera, LinkSimple } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Sheet } from "@/components/ui/misc";

const MATERI = [
  { judul: "Pengenalan Pecahan", jenis: "Bacaan", Icon: BookOpenText },
  { judul: "Video: Operasi Pecahan", jenis: "Video", Icon: VideoCamera },
  { judul: "Ringkasan Rumus (PDF)", jenis: "Berkas", Icon: FilePdf },
  { judul: "Latihan Interaktif", jenis: "Tautan", Icon: LinkSimple },
];

export default function CanvasSiswaMateri() {
  return (
    <div className="grid gap-6">
      <PageTitle
        icon={<BookOpenText weight="fill" aria-hidden />}
        title="Materi — Matematika"
        description="Bu Rina Sari · Bab 1: Bilangan Pecahan"
        crumbs={[{ label: "Beranda", href: "/canvas/siswa" }, { label: "Mapel", href: "/canvas/siswa/mapel" }, { label: "Materi" }]}
      />

      <div className="grid gap-3">
        {MATERI.map((m) => (
          <Sheet key={m.judul} className="flex items-center gap-3 p-4">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-kontrol bg-biru-muda text-biru">
              <m.Icon className="size-5" />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="truncate font-medium text-tinta">{m.judul}</span>
              <span className="text-sm text-tinta-2">{m.jenis}</span>
            </span>
          </Sheet>
        ))}
      </div>
    </div>
  );
}
