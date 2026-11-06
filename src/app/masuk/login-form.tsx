"use client";

import { useEffect, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { signIn } from "@/lib/auth/actions";
import { Field, Input } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";

export function LoginForm() {
  const { state, pending, onSubmit } = useFormAction(signIn);
  const [showPassword, setShowPassword] = useState(false);
  const home = state?.data;

  // Pindah ke beranda dengan muat halaman penuh agar cookie sesi yang baru ikut terkirim
  useEffect(() => {
    if (home) window.location.assign(home);
  }, [home]);

  return (
    <form method="post" onSubmit={onSubmit} className="mt-6 grid gap-5" noValidate>
      {home ? null : <FormMessage state={state} />}
      <Field label="Username" htmlFor="username">
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={Boolean(state?.error) || undefined}
        />
      </Field>
      <Field label="Kata sandi" htmlFor="password">
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            className="pr-12"
            aria-invalid={Boolean(state?.error) || undefined}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-r-kontrol text-tinta-2 hover:text-tinta"
          >
            {showPassword ? <EyeSlash aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
          </button>
        </div>
      </Field>
      <SubmitButton pending={pending} pendingText="Memeriksa..." className="w-full">
        Masuk
      </SubmitButton>
    </form>
  );
}
