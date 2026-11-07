"use client";

import { startTransition, useActionState, type FormEvent } from "react";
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
  // Toast dipanggil langsung saat aksi selesai, bukan lewat efek: formulir yang
  // barisnya ikut hilang (mis. Hapus mapel, Lepas ustadz) sudah tidak terpasang
  // ketika hasilnya tiba, sehingga efeknya tidak pernah jalan dan pesan tidak muncul.
  const [state, dispatch, pending] = useActionState<ActionState<T>, FormData>(async (prev, formData) => {
    const result = await action(prev, formData);
    if (showToast && result) {
      if (result.success) toast(result.success, "sukses");
      else if (result.error) toast(result.error, "galat");
    }
    return result;
  }, null);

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
