import { PageHeader, Sheet } from "@/components/ui/misc";
import { ChangePasswordForm } from "@/components/change-password-form";
import { requireRole } from "@/lib/auth/dal";
import { ADMIN_PASSWORD_NOTE, ROLE_LABEL, canChangeOwnPassword, type Role } from "@/lib/roles";
import { signOut } from "@/lib/auth/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export async function AccountPage({ role }: { role: Role }) {
  const viewer = await requireRole(role);
  const canChange = canChangeOwnPassword(viewer.role, viewer.isSuperAdmin);
  return (
    <>
      <PageHeader
        title="Akun"
        description={canChange ? "Data akun dikelola oleh admin sekolah. Kamu bisa mengganti kata sandi sendiri." : "Data akun dan kata sandi Admin dikelola Super Admin."}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Sheet className="p-5">
          <dl className="grid gap-4">
            <div>
              <dt className="text-sm text-tinta-2">Nama</dt>
              <dd className="font-medium">{viewer.fullName}</dd>
            </div>
            <div>
              <dt className="text-sm text-tinta-2">Username</dt>
              <dd className="font-medium">{viewer.username}</dd>
            </div>
            <div>
              <dt className="text-sm text-tinta-2">Peran</dt>
              <dd className="font-medium">{ROLE_LABEL[viewer.role]}</dd>
            </div>
          </dl>
          <form action={signOut} className="mt-6 lg:hidden">
            <SubmitButton variant="kedua" pendingText="Keluar..." className="w-full">
              Keluar dari akun
            </SubmitButton>
          </form>
        </Sheet>
        <Sheet className="p-5">
          {canChange ? (
            <>
              <h2 className="font-display text-lg font-bold">Ganti kata sandi</h2>
              <ChangePasswordForm />
            </>
          ) : (
            <>
              <h2 className="font-display text-lg font-bold">Kata sandi</h2>
              <p className="mt-2 text-sm text-tinta-2">{ADMIN_PASSWORD_NOTE}</p>
            </>
          )}
        </Sheet>
      </div>
    </>
  );
}
