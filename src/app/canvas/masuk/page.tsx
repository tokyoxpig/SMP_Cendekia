import { Notepad, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Sheet } from "@/components/ui/misc";

export default function CanvasMasuk() {
  return (
    <div className="grid min-h-[70vh] place-items-center">
      <Sheet className="w-full max-w-sm p-6 sm:p-8">
        <div className="mb-6 grid justify-items-center gap-3 text-center">
          <span className="grid size-12 place-items-center rounded-panel bg-biru text-on-biru" aria-hidden>
            <Notepad weight="fill" className="size-7" />
          </span>
          <div className="grid gap-0.5">
            <h1 className="font-display text-xl font-extrabold text-tinta">Masuk LMS</h1>
            <p className="text-sm text-tinta-2">SMP Cendekia Darussalam</p>
          </div>
        </div>

        <form className="grid gap-4">
          <Field label="Username" htmlFor="username">
            <Input id="username" name="username" placeholder="mis. ahmad.rizki" autoComplete="username" />
          </Field>
          <Field label="Kata sandi" htmlFor="password">
            <Input id="password" name="password" type="password" placeholder="••••••••" autoComplete="current-password" />
          </Field>

          <p role="alert" className="flex items-start gap-2 rounded-kontrol bg-merah-muda px-3 py-2.5 text-sm text-merah">
            <WarningCircle aria-hidden weight="bold" className="mt-0.5 size-4 shrink-0" />
            <span>Username atau kata sandi salah</span>
          </p>

          <Button type="submit" className="w-full">
            Masuk
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-tinta-2">
          Pratinjau tampilan saja — autentikasi belum tersambung.
        </p>
      </Sheet>
    </div>
  );
}
