import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/dal";
import { homeFor } from "@/lib/roles";

// Biasanya proxy sudah mengarahkan "/" ke beranda role.
// Komponen ini cadangan bila klaim role belum ada di token.
async function Redirector(): Promise<null> {
  const viewer = await getViewer();
  redirect(viewer ? homeFor(viewer.role) : "/masuk");
}

export default function Home() {
  return (
    <Suspense fallback={<p className="p-6 text-tinta-2">Membuka LMS...</p>}>
      <Redirector />
    </Suspense>
  );
}
