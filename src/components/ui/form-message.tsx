import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import type { ActionState } from "@/lib/action-state";

export function FormMessage({ state, className }: { state: ActionState<unknown>; className?: string }) {
  if (!state?.error && !state?.success) return null;
  const isError = Boolean(state.error);
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-kontrol px-3 py-2.5 text-sm",
        isError ? "bg-merah-muda text-merah" : "bg-sukses-muda text-sukses",
        className,
      )}
    >
      {isError ? (
        <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0" weight="bold" />
      ) : (
        <CheckCircle aria-hidden className="mt-0.5 size-4 shrink-0" weight="bold" />
      )}
      <span>{state.error ?? state.success}</span>
    </p>
  );
}
