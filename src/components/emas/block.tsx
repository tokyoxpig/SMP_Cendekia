import type { ReactNode } from "react";
import { SectionTitle } from "@/components/ui/misc";

// Blok ala EMAS3: kartu putih dengan judul bergaris kuning pendek
// `fill`: isi mengisi sisa tinggi blok (mis. donat di tengah saat sebaris dengan blok yang lebih tinggi)
export function Block({ title, action, description, children, fill = false }: { title: string; action?: ReactNode; description?: ReactNode; children: ReactNode; fill?: boolean }) {
  return (
    <section className={`min-w-0 rounded-md border border-garis bg-lembar p-4 sm:p-5 ${fill ? "flex flex-col" : ""}`}>
      <SectionTitle action={action}>{title}</SectionTitle>
      {description ? <div className="-mt-1 mb-4 max-w-[75ch] text-sm text-tinta-2">{description}</div> : null}
      {fill ? <div className="flex min-h-0 flex-1 flex-col justify-center">{children}</div> : children}
    </section>
  );
}
