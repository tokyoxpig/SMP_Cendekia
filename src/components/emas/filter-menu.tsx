import Link from "next/link";
import { CaretDown, Check, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

// Tombol saring ala EMAS3 ("All ▾", "Sort by ▾"): tombol slate gelap yang membuka
// daftar pilihan. Tiap pilihan adalah tautan biasa, jadi berjalan tanpa JavaScript
// dan pilihannya tersimpan di URL.

export type FilterOption = { value: string; label: string; href: string };

export function FilterMenu({ label, value, options, align = "left" }: { label: string; value: string; options: FilterOption[]; align?: "left" | "right" }) {
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <details className="group relative">
      <summary
        aria-label={`${label}: ${current.label}`}
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md md:min-h-9 bg-(--emas-slate) px-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-(--emas-slate-tekan) [&::-webkit-details-marker]:hidden"
      >
        {current.label}
        <CaretDown aria-hidden className="size-3.5 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <ul
        className={cn(
          "absolute top-[calc(100%+4px)] z-30 grid min-w-48 gap-0.5 rounded-md border border-garis bg-lembar p-1 shadow-[0_12px_28px_-12px_rgb(15_26_51/0.4)]",
          align === "right" ? "right-0" : "left-0",
        )}
      >
        {options.map((o) => {
          const active = o.value === current.value;
          return (
            <li key={o.value}>
              <Link
                href={o.href}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-3 rounded px-3 text-sm md:min-h-9",
                  active ? "bg-(--emas-kuning) font-semibold text-(--emas-on-kuning)" : "text-tinta hover:bg-lembar-2",
                )}
              >
                {o.label}
                {active ? <Check aria-hidden className="size-4" weight="bold" /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

// Kolom cari bergaris bawah seperti di EMAS; dikirim dengan Enter (GET)
export function SearchField({ name = "q", defaultValue, placeholder, hidden }: { name?: string; defaultValue?: string; placeholder: string; hidden?: Record<string, string> }) {
  return (
    <form role="search" className="relative w-full sm:w-64">
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor={`cari-${name}`} className="sr-only">
        {placeholder}
      </label>
      <input
        id={`cari-${name}`}
        name={name}
        type="search"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="min-h-9 w-full border-b border-garis-kuat bg-transparent py-1.5 pl-1 pr-8 text-sm text-tinta placeholder:text-tinta-2 focus:border-(--emas-kuning-tekan) focus:outline-none"
      />
      <button type="submit" aria-label="Cari" className="absolute right-0 top-1/2 grid size-8 -translate-y-1/2 place-items-center text-tinta-2 hover:text-tinta">
        <MagnifyingGlass aria-hidden className="size-4" />
      </button>
    </form>
  );
}
