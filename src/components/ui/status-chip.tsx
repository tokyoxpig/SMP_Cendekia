import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Tone = "sukses" | "merah" | "netral" | "stabilo";

const tones: Record<Tone, string> = {
  sukses: "bg-sukses-muda text-sukses",
  merah: "bg-merah-muda text-merah",
  netral: "bg-lembar-2 text-tinta-2",
  stabilo: "bg-stabilo-muda text-tinta",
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
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
