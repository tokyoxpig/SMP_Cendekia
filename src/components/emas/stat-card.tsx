import Link from "next/link";

// Kartu angka dashboard: label di atas, angka besar di tengah. Bisa jadi tautan.
export function StatCard({ label, value, tone, href }: { label: string; value: string; tone?: "merah"; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-tinta-2">{label}</p>
      <p className={`angka font-display text-4xl font-extrabold leading-tight ${tone === "merah" ? "text-merah" : "text-tinta"}`}>{value}</p>
    </>
  );
  const cls = "grid content-center justify-items-center gap-0.5 rounded-md border border-garis bg-lembar px-5 py-4 text-center";
  return href ? (
    <Link href={href} className={`${cls} transition-colors duration-150 hover:border-garis-kuat hover:bg-lembar-2`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
