import type { ReactNode } from "react";

// Lembar isi: judul kalimat biasa (bukan label huruf kapital), lalu isi.
// Lembar putih di atas dasar biru muda, tanpa bayangan; elevasi cukup dari warna dasar.
// `flush`: isi menempel ke tepi (untuk daftar tabel/geser), judul tetap ber-padding
// `fill`: panel setinggi barisnya dan isinya boleh memanjang mengisi sisa ruang
export function Panel({
  title,
  action,
  children,
  flush = false,
  fill = false,
  description,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  flush?: boolean;
  fill?: boolean;
  description?: ReactNode;
}) {
  return (
    <section
      className={`min-w-0 rounded-panel bg-lembar ${
        flush ? "py-4 sm:py-5" : "p-4 sm:p-5"
      } ${fill ? "flex h-full flex-col" : ""}`}
    >
      <div className={`flex items-center justify-between gap-4 ${flush ? "px-4 sm:px-5" : ""}`}>
        <h2 className="text-[1.0625rem] font-extrabold leading-snug text-tinta">
          {title}
        </h2>
        {action}
      </div>
      {description ? (
        <div className={`mt-2 text-sm text-tinta-2 ${flush ? "px-4 sm:px-5" : ""}`}>{description}</div>
      ) : null}
      {fill ? (
        <div className="mt-4 flex min-h-0 flex-1 flex-col">{children}</div>
      ) : (
        <div className="mt-4">{children}</div>
      )}
    </section>
  );
}