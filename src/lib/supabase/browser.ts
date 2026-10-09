"use client";

import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

// Dipakai di browser hanya untuk mengunggah berkas langsung ke Storage,
// supaya berkas 10 MB tidak melewati server (batas body serverless).
export function createBrowserSupabase() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
