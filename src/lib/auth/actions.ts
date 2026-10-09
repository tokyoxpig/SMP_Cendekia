"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, type ActionState } from "@/lib/action-state";
import { homeFor, isRole } from "@/lib/roles";
import { normalizeUsername, usernameToEmail } from "@/lib/auth/username";
import { getViewer } from "@/lib/auth/dal";

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return fail("Isi username dan kata sandi terlebih dahulu.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });

  // US-2: jangan sebutkan bagian mana yang salah
  if (error || !data.user) {
    return fail("Username atau kata sandi salah");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, deleted_at")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || profile.deleted_at || !isRole(profile.role)) {
    await supabase.auth.signOut();
    return fail("Akun ini sudah dinonaktifkan. Hubungi admin sekolah.");
  }

  redirect(homeFor(profile.role));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/masuk");
}

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/keluar");

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next.length < 8) {
    return fail("Kata sandi baru minimal 8 karakter.", { next: "Minimal 8 karakter." });
  }
  if (next !== confirm) {
    return fail("Konfirmasi kata sandi tidak sama.", { confirm: "Ketik ulang kata sandi baru yang sama." });
  }

  const supabase = await createClient();
  const { error: checkError } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(viewer.username),
    password: current,
  });
  if (checkError) {
    return fail("Kata sandi lama salah.", { current: "Kata sandi lama salah." });
  }

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) {
    return fail("Kata sandi belum bisa diganti. Coba lagi beberapa saat lagi.");
  }
  return ok("Kata sandi berhasil diganti.");
}
