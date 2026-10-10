import type { ReactNode } from "react";
import { Sheet } from "@/components/ui/misc";

// Judul panel dengan garis stabilo pendek di bawahnya
// `flush`: isi menempel ke tepi panel (untuk daftar geser), judul tetap ber-padding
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
    <Sheet className={`${flush ? "min-w-0 py-4 sm:py-6" : "min-w-0 p-4 sm:p-6"} ${fill ? "flex h-full flex-col" : ""}`}>
      <div className={`mb-4 flex items-end justify-between gap-4 ${flush ? "px-4 sm:px-6" : ""}`}>
        <h2 className="font-display text-lg font-bold text-tinta after:mt-1.5 after:block after:h-[3px] after:w-10 after:rounded-full after:bg-stabilo after:content-['']">
          {title}
        </h2>
        {action}
      </div>
      {description ? <div className={`-mt-2 mb-4 text-sm text-tinta-2 ${flush ? "px-4 sm:px-6" : ""}`}>{description}</div> : null}
      {fill ? <div className="flex min-h-0 flex-1 flex-col">{children}</div> : children}
    </Sheet>
  );
}
