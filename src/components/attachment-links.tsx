import { DownloadSimple, LinkSimple } from "@phosphor-icons/react/dist/ssr";
import { signedUrl } from "@/lib/data/queries";
import { formatFileSize } from "@/lib/format";

// Tombol buka berkas (URL bertanda tangan, berlaku 30 menit) dan tautan luar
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
  const url = await signedUrl(bucket, path, name);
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
      {url ? (
        <a
          href={url}
          className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-kontrol border border-garis-kuat bg-lembar px-3 text-sm hover:bg-lembar-2"
        >
          <DownloadSimple aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{name ?? "Unduh berkas"}</span>
          {size ? <span className="shrink-0 text-tinta-2">{formatFileSize(size)}</span> : null}
        </a>
      ) : null}
      {link ? (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-kontrol border border-garis-kuat bg-lembar px-3 text-sm hover:bg-lembar-2"
        >
          <LinkSimple aria-hidden className="size-4 shrink-0" />
          <span className="truncate">Buka {linkHost}</span>
        </a>
      ) : null}
    </div>
  );
}
