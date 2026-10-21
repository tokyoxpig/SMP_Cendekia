"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Key, X } from "@phosphor-icons/react";

// Pengingat ganti kata sandi awal (US-15, R-04): bisa diabaikan dan tidak memblokir.
// Setelah ditutup, tidak muncul lagi sampai tab browser ditutup.
const KEY = "pengingat-sandi-ditutup";
const listeners = new Set<() => void>();

function readDismissed() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function PasswordReminder({ href }: { href: string }) {
  // Saat render di server dianggap sudah ditutup agar tidak berkedip
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => true);
  if (dismissed) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // penyimpanan diblokir: cukup sembunyikan untuk halaman ini
    }
    listeners.forEach((l) => l());
  };

  return (
    <div role="status" className="mb-5 flex items-start gap-3 rounded-md border border-(--emas-kuning-tekan)/40 bg-(--emas-kuning-muda) px-4 py-3">
      <Key aria-hidden className="mt-0.5 size-5 shrink-0 text-tinta" weight="bold" />
      <p className="min-w-0 flex-1 text-sm">
        Kamu masih memakai kata sandi awal dari sekolah. Demi keamanan akunmu,{" "}
        <Link href={href} className="font-semibold text-(--emas-tautan) hover:underline">
          ganti kata sandi
        </Link>{" "}
        sekarang.
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Tutup pengingat"
        className="-m-2 grid size-11 shrink-0 place-items-center rounded-kontrol text-tinta-2 hover:text-tinta"
      >
        <X aria-hidden className="size-4" weight="bold" />
      </button>
    </div>
  );
}
