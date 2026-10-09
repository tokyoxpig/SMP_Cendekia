"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { ActionState } from "@/lib/action-state";

// React 19 otomatis mengosongkan <form action={...}> setelah aksi selesai,
// termasuk saat aksi gagal, sehingga isian pengguna hilang bersama pesan galat.
// Hook ini mengirim formulir lewat onSubmit agar isian tetap ada; pengosongan
// dilakukan sendiri hanya bila memang diinginkan (mis. setelah berhasil).
export function useFormAction(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState<ActionState, FormData>(action, null);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  };

  return { state, pending, onSubmit };
}
