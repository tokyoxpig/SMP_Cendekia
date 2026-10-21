import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { PageHeader, Sheet } from "@/components/ui/misc";
import { isRole } from "@/lib/roles";
import { NewUserForm } from "./new-user-form";

export const metadata: Metadata = { title: "Tambah pengguna" };

export default async function NewUserPage({ searchParams }: PageProps<"/admin/pengguna/baru">) {
  const viewer = await requireRole("admin");
  const params = await searchParams;
  const semester = await getActiveSemester();
  const supabase = await createClient();
  const { data: classes } = semester
    ? await supabase.from("classes").select("id, nama").eq("semester_id", semester.id).is("deleted_at", null).order("nama")
    : { data: [] };

  return (
    <>
      <PageHeader
        back={
          <Link href="/admin/pengguna" className="inline-flex items-center gap-1.5 text-sm text-tinta-2 hover:text-tinta">
            <ArrowLeft aria-hidden className="size-4" /> Pengguna
          </Link>
        }
        title="Tambah pengguna"
        description="Kata sandi awal dibuat acak oleh sistem dan hanya tampil sekali setelah akun dibuat, beserta PDF daftar akunnya."
      />
      <Sheet className="p-5 sm:p-6">
        <NewUserForm
          classes={classes ?? []}
          defaultRole={typeof params.peran === "string" && isRole(params.peran) ? params.peran : "siswa"}
          allowAdmin={viewer.isSuperAdmin}
        />
      </Sheet>
    </>
  );
}
