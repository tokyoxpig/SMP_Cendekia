"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle, WarningCircle, X } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

// ────────────────────────────────────────────
// Tipe & context
// ────────────────────────────────────────────
type Tone = "sukses" | "galat";

type ToastItem = {
  id: number;
  message: string;
  tone: Tone;
};

type ShowToast = (message: string, tone?: Tone) => void;

const ToastContext = createContext<ShowToast | null>(null);

let _seq = 0;
const DURATION = 4000; // ms

// ────────────────────────────────────────────
// Provider — pasang sekali di root layout
// ────────────────────────────────────────────
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback<ShowToast>((message, tone = "sukses") => {
    const id = ++_seq;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => dismiss(id), DURATION);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Portal: pojok kanan bawah, z-index tinggi */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 w-[min(22rem,calc(100vw-2rem))]"
      >
        {toasts.map((t) => (
          <ToastBubble key={t.id} item={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// ────────────────────────────────────────────
// Bubble tunggal
// ────────────────────────────────────────────
function ToastBubble({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  // Animasi masuk: opacity 0 → 1, translateY 8px → 0
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 180, easing: "ease-out", fill: "forwards" },
    );
  }, []);

  const isSukses = item.tone === "sukses";

  return (
    <div
      ref={ref}
      role={isSukses ? "status" : "alert"}
      className={cn(
        "flex items-start gap-3 rounded-panel border px-4 py-3 shadow-lg text-sm",
        isSukses
          ? "border-[color-mix(in_srgb,var(--sukses)_30%,transparent)] bg-sukses-muda text-sukses"
          : "border-[color-mix(in_srgb,var(--merah)_30%,transparent)] bg-merah-muda text-merah",
      )}
    >
      {isSukses ? (
        <CheckCircle aria-hidden weight="bold" className="mt-0.5 size-4 shrink-0" />
      ) : (
        <WarningCircle aria-hidden weight="bold" className="mt-0.5 size-4 shrink-0" />
      )}
      <span className="flex-1 leading-snug">{item.message}</span>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        onClick={() => onDismiss(item.id)}
        className="shrink-0 rounded opacity-60 hover:opacity-100 focus:outline-none"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

// ────────────────────────────────────────────
// Hook pakai di komponen client
// ────────────────────────────────────────────
export function useToast(): ShowToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast: ToastProvider belum dipasang di layout.");
  return ctx;
}
