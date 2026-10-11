import type { ReactNode } from "react";

// Tata letak formulir isi kelas (materi, tugas, kuis): area menulis di kiri,
// panel Pengaturan di kanan yang ikut menempel saat digulir. Di layar kecil
// panel turun ke bawah area menulis.
export function EditorLayout({ main, aside }: { main: ReactNode; aside: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 border-b border-garis pb-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid min-w-0 content-start gap-5">{main}</div>
      <aside aria-label="Pengaturan" className="lg:sticky lg:top-36 lg:self-start">
        <div className="grid gap-5 rounded-md border border-garis bg-lembar-2 p-4">
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-tinta-2">Pengaturan</h3>
          {aside}
        </div>
      </aside>
    </div>
  );
}

// Judul halaman formulir: ikon jenis isi + judul + keterangan singkat
export function EditorHeading({ icon, title, note }: { icon: ReactNode; title: string; note?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-md bg-biru-muda text-biru [&_svg]:size-6">
        {icon}
      </span>
      <div className="grid min-w-0">
        <h2 className="font-display text-xl font-bold leading-tight text-tinta">{title}</h2>
        {note ? <p className="text-sm text-tinta-2">{note}</p> : null}
      </div>
    </div>
  );
}
