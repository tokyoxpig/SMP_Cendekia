"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";

// Dialog konfirmasi milik aplikasi, pengganti window.confirm ("localhost says").
// Memakai <dialog> bawaan: fokus terkunci di dalam, Esc = batal, latar diredupkan.
export type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "utama" | "bahaya";
};

function ConfirmDialog({ title, message, confirmLabel = "Ya, lanjutkan", cancelLabel = "Batal", tone = "utama", onClose }: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="konfirmasi-judul"
      onCancel={(event) => {
        event.preventDefault();
        onClose(false);
      }}
      // Klik di luar kotak (pada latar) = batal
      onClick={(event) => {
        if (event.target === ref.current) onClose(false);
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel border border-garis bg-lembar p-0 text-tinta shadow-[0_24px_60px_-20px_rgb(15_26_51/0.45)] backdrop:bg-[rgb(10_17_34/0.45)]"
    >
      <div className="grid gap-2 px-6 pb-2 pt-6">
        <h2 id="konfirmasi-judul" className="font-display text-lg font-bold">
          {title}
        </h2>
        {message ? <div className="text-[0.9375rem] leading-relaxed text-tinta-2">{message}</div> : null}
      </div>
      <div className="flex flex-wrap justify-end gap-2 px-6 pb-6 pt-4">
        <button type="button" onClick={() => onClose(false)} className={buttonClass("kedua")}>
          {cancelLabel}
        </button>
        <button type="button" autoFocus onClick={() => onClose(true)} className={buttonClass(tone === "bahaya" ? "bahaya" : "utama")}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

// Pemakaian: const { confirm, dialog } = useConfirm(); ... if (await confirm({...})) ...; render {dialog}
export function useConfirm() {
  const [request, setRequest] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ options, resolve })),
    [],
  );

  const dialog = request ? (
    <ConfirmDialog
      {...request.options}
      onClose={(ok) => {
        request.resolve(ok);
        setRequest(null);
      }}
    />
  ) : null;

  return { confirm, dialog };
}
