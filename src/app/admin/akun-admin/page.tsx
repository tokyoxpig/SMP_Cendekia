import type { Metadata } from "next";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { requireSuperAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { SUPER_ADMIN_LABEL } from "@/lib/roles";
import { createAdminAccount, resetAdminPassword, setUserActive } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Akun Admin" };

type AdminRow = { id: string; username: string; full_name: string; is_active: boolean; is_super_admin: boolean };

// Pengelolaan akun Admin (US-16, R-05, R-06). Hanya Super Admin; Admin biasa dialihkan.
export default async function AdminAccountsPage() {
  const viewer = await requireSuperAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, username, full_name, is_active, is_super_admin")
    .eq("role", "admin")
    .is("deleted_at", null)
    .order("is_super_admin", { ascending: false })
    .order("full_name");
  const admins = (data ?? []) as AdminRow[];

  return (
    <>
      <PageHeader
        title="Akun Admin"
        description="Hanya Super Admin yang bisa membuat, mereset kata sandi, dan menonaktifkan akun Admin. Kata sandi dibuat acak dan hanya tampil sekali."
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section>
          {admins.length === 0 ? (
            <EmptyState icon={<ShieldCheck />} title="Belum ada akun Admin">
              Buat akun untuk Tata Usaha di formulir samping.
            </EmptyState>
          ) : (
            <Sheet className="divide-y divide-garis">
              {admins.map((a) => (
                <div key={a.id} className="grid gap-3 px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{a.full_name}</span>
                      <span className="block text-sm text-tinta-2">{a.username}</span>
                    </span>
                    {a.is_super_admin ? <StatusChip tone="stabilo">{SUPER_ADMIN_LABEL}</StatusChip> : null}
                    {a.is_active ? <StatusChip tone="sukses">Aktif</StatusChip> : <StatusChip tone="merah">Nonaktif</StatusChip>}
                  </div>
                  {a.id === viewer.id ? (
                    <p className="text-sm text-tinta-2">Akun Anda. Ganti kata sandi lewat menu Akun di kanan atas.</p>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      <ActionForm
                        action={resetAdminPassword.bind(null, a.id)}
                        submitLabel="Reset kata sandi"
                        submitVariant="kedua"
                        submitSize="sm"
                        confirmText={`Buat kata sandi baru untuk ${a.full_name}? Kata sandi lama tidak berlaku lagi.`}
                      />
                      <ActionForm
                        action={setUserActive.bind(null, a.id, !a.is_active)}
                        submitLabel={a.is_active ? "Nonaktifkan" : "Aktifkan"}
                        submitVariant={a.is_active ? "bahaya" : "utama"}
                        submitSize="sm"
                        confirmText={a.is_active ? `Nonaktifkan akun ${a.full_name}? Ia langsung tidak bisa masuk.` : undefined}
                      />
                    </div>
                  )}
                </div>
              ))}
            </Sheet>
          )}
        </section>

        <Sheet className="h-fit p-5">
          <SectionTitle>Buat akun Admin</SectionTitle>
          <ActionForm action={createAdminAccount} submitLabel="Buat akun" resetOnSuccess>
            <Field label="Nama lengkap" htmlFor="full_name">
              <Input id="full_name" name="full_name" required maxLength={120} autoComplete="off" />
            </Field>
            <Field label="Username" htmlFor="username" hint="Huruf kecil, angka, titik. Contoh: najwa.amalia">
              <Input id="username" name="username" required pattern="[a-z0-9._]{3,32}" autoCapitalize="none" spellCheck={false} autoComplete="off" />
            </Field>
            <Field label="Nomor HP" htmlFor="phone" hint="Opsional.">
              <Input id="phone" name="phone" type="tel" inputMode="tel" maxLength={30} />
            </Field>
          </ActionForm>
        </Sheet>
      </div>
    </>
  );
}
