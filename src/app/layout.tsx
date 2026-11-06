import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

// Figtree: satu keluarga huruf untuk seluruh aplikasi (sistem "Kalender Sekolah").
// Tebal 900 untuk angka tanggal dan judul, 400/600 untuk isi.
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "LMS Cendekia",
    template: "%s · LMS Cendekia",
  },
  description: "Learning Management System SMP Cendekia Darussalam Aceh",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#04296d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${figtree.variable} antialiased`}>
      <body className="min-h-[100dvh]">
          <ToastProvider>{children}</ToastProvider>
        </body>
    </html>
  );
}
