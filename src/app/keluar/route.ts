import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

// Mengakhiri sesi lalu kembali ke halaman masuk.
// Dipakai saat sesi tidak valid atau akun sudah dinonaktifkan.
export async function GET(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/masuk";
  url.search = "";
  const response = NextResponse.redirect(url);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
