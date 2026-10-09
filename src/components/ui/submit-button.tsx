"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";

export function SubmitButton({
  children,
  pending = false,
  pendingText = "Menyimpan...",
  variant = "utama",
  size = "md",
  className,
  disabled,
  ...props
}: ComponentProps<"button"> & {
  pending?: boolean;
  pendingText?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  // Untuk <form action={...}> biasa (mis. tombol Keluar), status diambil dari useFormStatus
  const status = useFormStatus();
  const busy = pending || status.pending;
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      aria-busy={busy}
      className={buttonClass(variant, size, className)}
      {...props}
    >
      {busy ? pendingText : children}
    </button>
  );
}
