import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Tone = "sukses" | "merah" | "netral" | "stabilo";

const tones: Record<Tone, string> = {
  sukses: "bg-sukses-muda text-sukses ring-sukses/15",
  merah: "bg-merah-muda text-merah ring-merah/15",
  netral: "bg-lembar-2 text-tinta-2 ring-garis",
  stabilo: "bg-stabilo-muda text-stabilo-tinta ring-stabilo/40",
};

export function StatusChip({
  tone = "netral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[0.75rem] font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
