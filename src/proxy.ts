import type { NextRequest } from "next/server";
import { redirectWithCookies, updateSession } from "@/lib/supabase/proxy";
import { homeFor, isRole, ROLES } from "@/lib/roles";

// Pemeriksaan cepat di sisi server sebelum halaman dirender (TR-02):
// - belum login  -> /masuk
// - sudah login  -> tidak bisa membuka area role lain
// Pemeriksaan penuh tetap dilakukan di setiap halaman/aksi (requireRole) dan di RLS.
export async function proxy(request: NextRequest) {
  const { response, claims } = await updateSession(request);
  const { pathname } = request.nextUrl;

  // /canvas adalah pratinjau tampilan statis (mock data), boleh diakses tanpa login.
  const publicPath = pathname === "/masuk" || pathname === "/keluar" || pathname.startsWith("/canvas");
  const area = pathname.split("/")[1];
  const role = (claims?.app_metadata as { role?: unknown } | undefined)?.role;

  if (!claims) {
    return publicPath ? response : redirectWithCookies(request, response, "/masuk");
  }

  if (isRole(role)) {
    if (pathname === "/" || pathname === "/masuk") {
      return redirectWithCookies(request, response, homeFor(role));
    }
    if ((ROLES as readonly string[]).includes(area) && area !== role) {
      return redirectWithCookies(request, response, homeFor(role));
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|webp|ico|txt)$).*)"],
};
