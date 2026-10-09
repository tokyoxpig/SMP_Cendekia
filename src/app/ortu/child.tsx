import Link from "next/link";
import { Student } from "@phosphor-icons/react/dist/ssr";
import { getChildren, getStudentClass } from "@/lib/data/queries";
import { EmptyState } from "@/components/ui/misc";
import { cn } from "@/lib/cn";

// Menentukan anak yang sedang dilihat dari ?anak=. Hanya anak yang tertaut
// dengan akun ini yang bisa dipilih (R-12), selebihnya diabaikan.
export async function resolveChild(parentId: string, searchParams: Record<string, string | string[] | undefined>) {
  const children = await getChildren(parentId);
  const wanted = typeof searchParams.anak === "string" ? searchParams.anak : null;
  const child = children.find((c) => c.id === wanted) ?? children[0] ?? null;
  const kelas = child ? await getStudentClass(child.id) : null;
  return { children, child, kelas };
}

export function ChildSwitcher({
  kids,
  activeId,
  basePath,
}: {
  kids: { id: string; full_name: string }[];
  activeId: string;
  basePath: string;
}) {
  if (kids.length < 2) return null;
  return (
    <nav aria-label="Pilih anak" className="mb-6 flex flex-wrap gap-1.5">
      {kids.map((c) => (
        <Link
          key={c.id}
          href={`${basePath}?anak=${c.id}`}
          aria-current={c.id === activeId ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center rounded-full border px-4 text-sm",
            c.id === activeId ? "border-biru bg-biru text-on-biru" : "border-garis-kuat bg-lembar text-tinta-2 hover:text-tinta",
          )}
        >
          {c.full_name}
        </Link>
      ))}
    </nav>
  );
}

export function NoChild() {
  return (
    <EmptyState icon={<Student />} title="Belum ada anak yang tertaut">
      Akun Anda belum dihubungkan dengan data siswa. Silakan hubungi Tata Usaha sekolah agar akun ditautkan dengan anak Anda.
    </EmptyState>
  );
}
