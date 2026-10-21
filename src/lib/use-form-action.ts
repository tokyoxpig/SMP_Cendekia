"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { ActionState } from "@/lib/action-state";

// React 19 otomatis mengosongkan <form action={...}> setelah aksi selesai,
// termasuk saat aksi gagal, sehingga isian pengguna hilang bersama pesan galat.
// Hook ini mengirim formulir lewat onSubmit agar isian tetap ada; pengosongan
// dilakukan sendiri hanya bila memang diinginkan (mis. setelah berhasil).
export function useFormAction<T = never>(action: (prev: ActionState<T>, formData: FormData) => Promise<ActionState<T>>) {
  const [state, dispatch, pending] = useActionState<ActionState<T>, FormData>(action, null);

  const submit = (formData: FormData) => startTransition(() => dispatch(formData));

  // Isi formulir diambil saat ditekan (sebelum dialog konfirmasi apa pun), lalu dikirim
  const readForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    return new FormData(event.currentTarget, submitter);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => submit(readForm(event));

  return { state, pending, onSubmit, readForm, submit };
}
