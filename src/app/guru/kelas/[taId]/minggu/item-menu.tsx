"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { DotsThreeVertical, Eye, EyeSlash, PencilSimple } from "@phosphor-icons/react";
import { ActionForm } from "@/components/ui/action-form";
import { Select } from "@/components/ui/field";
import { moveItemToSection, setItemPublished } from "@/app/guru/actions";
import { cn } from "@/lib/cn";

// Menu kelola satu aktivitas di mode ubah (seperti menu "Edit" per aktivitas di EMAS):
// ubah, tampilkan/sembunyikan, pindah ke minggu lain
export function ItemMenu({
  taId,
  kind,
  id,
  title,
  editHref,
  published,
  sectionId,
  sections,
}: {
  taId: string;
  kind: "materi" | "tugas" | "kuis";
  id: string;
  title: string;
  editHref: string;
  published: boolean;
  sectionId: string | null;
  sections: { id: string; title: string }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      // Dialog konfirmasi dirender di dalam menu, jadi klik di dalamnya tidak menutup menu
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Kelola ${title}`}
        className={cn(
          "grid w-11 place-items-center rounded-panel border border-garis text-tinta-2 transition-colors duration-150 hover:border-garis-kuat hover:bg-lembar-2 hover:text-tinta",
          open && "border-biru text-biru",
        )}
      >
        <DotsThreeVertical aria-hidden className="size-5" weight="bold" />
      </button>

      {open ? (
        <div
          id={menuId}
          className="absolute right-0 top-[calc(100%+0.375rem)] z-30 grid w-72 gap-1 rounded-panel border border-garis bg-lembar p-2 shadow-[0_18px_40px_-18px_rgb(15_26_51/0.4)]"
        >
          <Link href={editHref} className="flex min-h-10 items-center gap-2.5 rounded-kontrol px-3 text-sm hover:bg-lembar-2">
            <PencilSimple aria-hidden className="size-4 text-tinta-2" /> Ubah
          </Link>
          <ActionForm toast
            action={setItemPublished.bind(null, taId, kind, id, !published)}
            hideMessage
            className="grid"
          >
            <button type="submit" className="flex min-h-10 w-full items-center gap-2.5 rounded-kontrol px-3 text-left text-sm hover:bg-lembar-2">
              {published ? <EyeSlash aria-hidden className="size-4 text-tinta-2" /> : <Eye aria-hidden className="size-4 text-tinta-2" />}
              {published ? "Sembunyikan dari siswa" : "Tampilkan ke siswa"}
            </button>
          </ActionForm>
          <ActionForm toast
            action={moveItemToSection.bind(null, taId, kind, id)}
            hideMessage
            className="grid gap-2 border-t border-garis px-1 pb-1 pt-3"
            submitLabel="Pindahkan"
            submitVariant="kedua"
            submitSize="sm"
          >
            <label htmlFor={`${menuId}-minggu`} className="px-2 text-xs font-medium text-tinta-2">
              Pindah ke minggu
            </label>
            <Select id={`${menuId}-minggu`} name="section_id" defaultValue={sectionId ?? ""} className="min-h-9 text-sm">
              <option value="">Umum (tanpa minggu)</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </Select>
          </ActionForm>
        </div>
      ) : null}
    </div>
  );
}
