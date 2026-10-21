import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "utama" | "kedua" | "polos" | "bahaya";
export type ButtonSize = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-kontrol font-medium " +
  "transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px " +
  "disabled:pointer-events-none disabled:opacity-55 cursor-pointer select-none [&_svg]:shrink-0";

const variants: Record<ButtonVariant, string> = {
  utama: "tombol-utama bg-biru text-on-biru hover:bg-biru-tekan",
  kedua: "tombol-kedua border border-garis-kuat bg-lembar text-tinta hover:bg-lembar-2",
  polos: "text-tinta-2 hover:bg-lembar-2 hover:text-tinta",
  bahaya: "border border-merah/40 bg-lembar text-merah hover:bg-merah-muda",
};

const sizes: Record<ButtonSize, string> = {
  md: "min-h-11 px-4 text-[0.9375rem] [&_svg]:size-[18px]",
  // Kecil di desktop, tetap 44 px di HP agar mudah disentuh (T-08)
  sm: "min-h-11 px-3 text-sm md:min-h-9 [&_svg]:size-4",
};

export function buttonClass(variant: ButtonVariant = "utama", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "utama",
  size = "md",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "utama",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
