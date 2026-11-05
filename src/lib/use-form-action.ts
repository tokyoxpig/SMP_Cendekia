"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { ActionState } from "@/lib/action-state";
import { useToast } from "@/components/ui/toast";

// React 19 otomatis mengosongkan <form action={...}> setelah aksi selesai,
// termasuk saat aksi gagal, sehingga isian pengguna hilang bersama pesan galat.
// Hook ini mengirim formulir lewat onSubmit agar isian tetap ada; pengosongan
// dilakukan sendiri hanya bila memang diinginkan (mis. setelah berhasil).
export function useFormAction<T = never>(
  action: (prev: ActionState<T>, formData: FormData) => Promise<ActionState<T>>,
  { showToast = false }: { showToast?: boolean } = {},
) {
  const toast = useToast();
  const [state, dispatch, pending] = useActionState<ActionState<T>, FormData>(action, null);

  // Setiap kali state berubah dan showToast aktif, tampilkan toast floating
  const prevAt = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!showToast) return;
    if (!state) return;
    if (state.at === prevAt.current) return; // state lama, skip
    prevAt.current = state.at;
    if (state.success) toast(state.success, "sukses");
    else if (state.error) toast(state.error, "galat");
  }, [state, showToast, toast]);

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
