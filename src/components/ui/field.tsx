import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export const inputClass =
  "w-full min-h-11 rounded-kontrol border border-garis-kuat bg-lembar px-3 py-2 text-[0.9375rem] text-tinta " +
  "placeholder:text-tinta-2 transition-colors duration-150 hover:border-tinta-2 " +
  "focus:border-biru focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-biru " +
  "aria-[invalid=true]:border-merah disabled:opacity-60";

// Label di atas, petunjuk opsional, pesan galat di bawah
export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-tinta">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="text-sm text-tinta-2">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-sm text-merah">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "min-h-28 leading-relaxed", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(inputClass, "pr-8", className)} {...props} />;
}

export function Checkbox({ label, className, ...props }: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]", className)}>
      <input type="checkbox" className="size-5 shrink-0 accent-(--biru)" {...props} />
      <span>{label}</span>
    </label>
  );
}
