"use client";

import { useRef } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { changePassword } from "@/lib/auth/actions";
import { Field, Input } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";

export function ChangePasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const { state, pending, onSubmit } = useFormAction(async (prev, formData) => {
    const result = await changePassword(prev, formData);
    if (result?.success) formRef.current?.reset();
    return result;
  });

  const fe = state?.fieldErrors ?? {};
  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} className="mt-4 grid gap-4">
      <FormMessage state={state} />
      <Field label="Kata sandi lama" htmlFor="current" error={fe.current}>
        <Input id="current" name="current" type="password" autoComplete="current-password" required aria-invalid={Boolean(fe.current) || undefined} />
      </Field>
      <Field label="Kata sandi baru" htmlFor="next" hint="Minimal 8 karakter." error={fe.next}>
        <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required aria-invalid={Boolean(fe.next) || undefined} />
      </Field>
      <Field label="Ketik ulang kata sandi baru" htmlFor="confirm" error={fe.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required aria-invalid={Boolean(fe.confirm) || undefined} />
      </Field>
      <div>
        <SubmitButton pending={pending}>Ganti kata sandi</SubmitButton>
      </div>
    </form>
  );
}
