import Link from "next/link";

// Kartu angka dashboard: label di atas, angka besar di tengah. Bisa jadi tautan.
export function StatCard({ label, value, tone, href }: { label: string; value: string; tone?: "merah"; href?: string }) {
  const body = (
    <>
      <p className="text-[0.8125rem] text-tinta-2">{label}</p>
      <p
        className={`angka mt-1 font-display text-[2rem] font-bold leading-none tracking-tight ${
          tone === "merah" ? "text-merah" : "text-tinta"
        }`}
      >
        {value}
      </p>
    </>
  );
  const cls =
    "grid content-center justify-items-start gap-0.5 rounded-panel border border-garis bg-lembar px-4 py-4 shadow-bayang";
  return href ? (
    <Link href={href} className={`${cls} transition-colors duration-150 hover:border-garis-kuat hover:bg-lembar-2`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
