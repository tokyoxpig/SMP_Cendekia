import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { homeFor, ROLES } from "@/lib/roles";

// Pemeriksaan cepat di sisi server sebelum halaman dirender (TR-02):
// - belum login  -> /masuk (kecuali halaman publik)
// - sudah login  -> tidak bisa membuka area role lain
// Hanya memeriksa tanda tangan token. Status akun diperiksa penuh di setiap
// halaman/aksi (requireRole) dan di RLS.
export async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const { pathname } = request.nextUrl;
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  // "/" adalah halaman awal publik; /canvas pratinjau tampilan statis (mock data). Keduanya boleh dibuka tanpa login.
  const publicPath = pathname === "/" || pathname === "/masuk" || pathname === "/keluar" || pathname.startsWith("/canvas");
  const area = pathname.split("/")[1];

  const go = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    return NextResponse.redirect(url);
  };

  if (!session) return publicPath ? response : go("/masuk");
  if (pathname === "/masuk") return go(homeFor(session.role));
  if ((ROLES as readonly string[]).includes(area) && area !== session.role) return go(homeFor(session.role));
  return response;
}

export const config = {
  // Rute unggah berkas tidak lewat proxy agar badan permintaan (hingga 10 MB)
  // tidak dipotong; rute itu memeriksa sesinya sendiri.
  matcher: ["/((?!api/unggah|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|txt)$).*)"],
};
