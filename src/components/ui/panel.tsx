import type { ReactNode } from "react";

// Judul panel: label huruf kecil + garis rambut di bawahnya, lalu isi.
// Tanpa kartu层层 supaya halaman tidak terlihat seperti tumpukan kotak.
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
      className={`min-w-0 rounded-panel border border-garis bg-lembar shadow-bayang ${
        flush ? "py-4 sm:py-5" : "p-4 sm:p-5"
      } ${fill ? "flex h-full flex-col" : ""}`}
    >
      <div className={`flex items-center justify-between gap-4 ${flush ? "px-4 sm:px-5" : ""}`}>
        <h2 className="font-display text-[0.8125rem] font-bold uppercase tracking-[0.07em] text-tinta-2">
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