import type { Metadata } from "next";
import { AccountPage } from "@/components/account-page";

export const metadata: Metadata = { title: "Akun" };

export default function Page() {
  return <AccountPage role="siswa" />;
}
