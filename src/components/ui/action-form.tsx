"use client";

import { useRef, type ReactNode } from "react";
import type { ActionState } from "@/lib/action-state";
import { useFormAction } from "@/lib/use-form-action";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ButtonSize, ButtonVariant } from "@/components/ui/button";

type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

// Formulir umum untuk Server Action: pesan sukses/galat di atas,
// tombol kirim dengan status "sedang menyimpan", konfirmasi opsional.
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel,
  submitVariant = "utama",
  submitSize = "md",
  confirmText,
  resetOnSuccess = false,
  hideMessage = false,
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
  resetOnSuccess?: boolean;
  hideMessage?: boolean;
  className?: string;
  footer?: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const { state, pending, onSubmit } = useFormAction(async (prev, formData) => {
    const result = await action(prev, formData);
    if (resetOnSuccess && result?.success && !result.error) formRef.current?.reset();
    return result;
  });

  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={(event) => {
        if (confirmText && !window.confirm(confirmText)) {
          event.preventDefault();
          return;
        }
        onSubmit(event);
      }}
    >
      {hideMessage ? null : <FormMessage state={state} />}
      {children}
      {submitLabel ? (
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pending={pending} variant={submitVariant} size={submitSize} pendingText={pendingLabel}>
            {submitLabel}
          </SubmitButton>
          {footer}
        </div>
      ) : null}
      {hideMessage && state?.error ? (
        <p role="alert" className="text-sm text-merah">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
