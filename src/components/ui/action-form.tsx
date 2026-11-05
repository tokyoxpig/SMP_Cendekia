"use client";

import { useRef, type ReactNode } from "react";
import type { ActionState } from "@/lib/action-state";
import { useFormAction } from "@/lib/use-form-action";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import type { ButtonSize, ButtonVariant } from "@/components/ui/button";

type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

// Formulir umum untuk Server Action: pesan sukses/galat di atas,
// tombol kirim dengan status "sedang menyimpan", konfirmasi opsional.
// toast=true: tampilkan notifikasi floating (pojok kanan bawah) alih-alih pesan inline.
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel,
  submitVariant = "utama",
  submitSize = "md",
  confirmText,
  confirmTitle,
  confirmLabel,
  resetOnSuccess = false,
  hideMessage = false,
  toast = false,
  className = "grid gap-4",
  footer,
}: {
  action: ServerAction;
  children?: ReactNode;
  submitLabel?: string;
  pendingLabel?: string;
  submitVariant?: ButtonVariant;
  submitSize?: ButtonSize;
  confirmText?: string;
  confirmTitle?: string; // judul dialog konfirmasi; confirmText menjadi isinya
  confirmLabel?: string; // label tombol "ya" di dialog; bawaan = submitLabel
  resetOnSuccess?: boolean;
  hideMessage?: boolean;
  /** Tampilkan notifikasi floating alih-alih pesan inline */
  toast?: boolean;
  className?: string;
  footer?: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const { confirm, dialog } = useConfirm();
  const { state, pending, onSubmit, readForm, submit } = useFormAction(
    async (prev, formData) => {
      const result = await action(prev, formData);
      if (resetOnSuccess && result?.success && !result.error) formRef.current?.reset();
      return result;
    },
    { showToast: toast },
  );

  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={async (event) => {
        if (!confirmText) return onSubmit(event);
        const formData = readForm(event);
        const ok = await confirm({
          title: confirmTitle ?? "Konfirmasi",
          message: confirmText,
          confirmLabel: confirmLabel ?? submitLabel,
          tone: submitVariant === "bahaya" ? "bahaya" : "utama",
        });
        if (ok) submit(formData);
      }}
    >
      {dialog}
      {hideMessage || toast ? null : <FormMessage state={state} />}
      {children}
      {submitLabel ? (
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pending={pending} variant={submitVariant} size={submitSize} pendingText={pendingLabel}>
            {submitLabel}
          </SubmitButton>
          {footer}
        </div>
      ) : null}
      {(hideMessage || toast) && state?.error ? (
        <p role="alert" className="text-sm text-merah">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
