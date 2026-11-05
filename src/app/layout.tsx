import type { Metadata, Viewport } from "next";
import { Lexend, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

// Lexend: dirancang untuk keterbacaan, dipakai untuk teks isi
const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
  display: "swap",
});

// Plus Jakarta Sans: font buatan Indonesia, dipakai untuk judul
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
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
    <html lang="id" className={`${lexend.variable} ${jakarta.variable} antialiased`}>
      <body className="min-h-[100dvh]">
          <ToastProvider>{children}</ToastProvider>
        </body>
    </html>
  );
}
