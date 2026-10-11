import { redirect } from "next/navigation";

// Halaman lama "Perlu dinilai": kini antrean ada di Beranda dan di tab tiap kelas
export default function OldGradingPage() {
  redirect("/guru");
}
