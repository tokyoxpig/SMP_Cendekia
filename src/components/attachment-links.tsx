import { ArrowSquareOut, DownloadSimple, LinkSimple } from "@phosphor-icons/react/dist/ssr";
import { fileUrl } from "@/lib/storage";
import { formatFileSize } from "@/lib/format";
import { isViewableFile } from "@/lib/files";


const chip = "inline-flex min-h-11 max-w-full items-center gap-2 rounded-kontrol border border-garis-kuat bg-lembar px-3 text-sm hover:bg-lembar-2";

// Tombol buka/unduh berkas (URL bertanda tangan, berlaku 30 menit) dan tautan luar
export async function AttachmentLinks({
  bucket,
  path,
  name,
  size,
  link,
}: {
  bucket: "materi" | "tugas";
  path?: string | null;
  name?: string | null;
  size?: number | null;
  link?: string | null;
}) {
  // DOCX/PPTX tidak bisa dibuka browser, jadi hanya diunduh
  const viewable = Boolean(path && isViewableFile(name ?? path));
  // URL unduh memaksa "simpan sebagai"; URL lihat tanpa itu agar PDF/gambar tampil di tab baru
  const [url, viewUrl] = await Promise.all([
    fileUrl(bucket, path, { downloadName: name ?? undefined }),
    viewable ? fileUrl(bucket, path) : Promise.resolve(null),
  ]);
  if (!url && !link) return null;
  const linkHost = link
    ? (() => {
        try {
          return new URL(link).hostname.replace(/^www\./, "");
        } catch {
          return "tautan";
        }
      })()
    : null;

  return (
    <div className="flex flex-wrap gap-2">
      {viewUrl ? (
        <span className="inline-flex max-w-full">
          <a href={viewUrl} target="_blank" rel="noopener noreferrer" className={`${chip} min-w-0 rounded-r-none`}>
            <ArrowSquareOut aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{name ?? "Buka berkas"}</span>
            {size ? <span className="shrink-0 text-tinta-2">{formatFileSize(size)}</span> : null}
          </a>
          {url ? (
            <a href={url} aria-label={`Unduh ${name ?? "berkas"}`} title="Unduh" className={`${chip} -ml-px rounded-l-none px-2.5`}>
              <DownloadSimple aria-hidden className="size-4" />
            </a>
          ) : null}
        </span>
      ) : url ? (
        <a href={url} className={chip}>
          <DownloadSimple aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{name ?? "Unduh berkas"}</span>
          {size ? <span className="shrink-0 text-tinta-2">{formatFileSize(size)}</span> : null}
        </a>
      ) : null}
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" className={chip}>
          <LinkSimple aria-hidden className="size-4 shrink-0" />
          <span className="truncate">Buka {linkHost}</span>
        </a>
      ) : null}
    </div>
  );
}
