import type { Metadata } from "next";
import { ClockCounterClockwise } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader, Sheet } from "@/components/ui/misc";
import { Select } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { AUDIT_ACTION_LABEL, AUDIT_TABLE_LABEL } from "@/lib/audit-labels";
import { formatDateTime } from "@/lib/format";
import { isRole, ROLE_LABEL } from "@/lib/roles";

export const metadata: Metadata = { title: "Log perubahan" };

const PAGE_SIZE = 50;
const HIDDEN_KEYS = new Set(["updated_at", "created_at", "id"]);

type Log = {
  id: number;
  table_name: string;
  record_id: string | null;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  actor_id: string | null;
  // Bisa berisi nilai lama di luar peran aplikasi (mis. ortu)
  actor_role: string | null;
  created_at: string;
};

function changedFields(log: Log) {
  // Event aplikasi: tampilkan rinciannya apa adanya
  if (log.action === "EVENT") return Object.keys(log.new_data ?? {});
  if (log.action !== "UPDATE" || !log.old_data || !log.new_data) return [];
  return Object.keys(log.new_data).filter(
    (k) => !HIDDEN_KEYS.has(k) && JSON.stringify(log.old_data?.[k]) !== JSON.stringify(log.new_data?.[k]),
  );
}

function show(value: unknown) {
  if (value === null || value === undefined) return "kosong";
  const s = typeof value === "string" ? value : JSON.stringify(value);
  return s.length > 40 ? `${s.slice(0, 40)}...` : s;
}

// Log audit sesuai TR-04 (UU PDP Pasal 31): siapa mengubah apa dan kapan
export default async function AuditLogPage({ searchParams }: PageProps<"/admin/log">) {
  await requireRole("admin");
  const params = await searchParams;
  const table = typeof params.tabel === "string" && params.tabel in AUDIT_TABLE_LABEL ? params.tabel : "";
  const page = Math.max(1, Number(params.hal) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("audit_logs")
    .select("id, table_name, record_id, action, old_data, new_data, actor_id, actor_role, created_at")
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (table) query = query.eq("table_name", table);
  const { data } = await query;
  const all = (data ?? []) as Log[];
  const logs = all.slice(0, PAGE_SIZE);
  const hasNext = all.length > PAGE_SIZE;

  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length
    ? await supabase.from("people").select("id, full_name").in("id", actorIds)
    : { data: [] as { id: string; full_name: string }[] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, a.full_name]));

  const pageHref = (p: number) => {
    const sp = new URLSearchParams();
    if (table) sp.set("tabel", table);
    if (p > 1) sp.set("hal", String(p));
    const s = sp.toString();
    return s ? `/admin/log?${s}` : "/admin/log";
  };

  return (
    <>
      <PageHeader
        title="Log perubahan"
        description="Setiap perubahan data master, nilai, dan presensi tercatat beserta pelaku dan waktunya. Log tidak bisa diubah atau dihapus."
      />
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <label htmlFor="tabel" className="text-sm font-medium">
            Jenis data
          </label>
          <Select id="tabel" name="tabel" defaultValue={table} className="w-64">
            <option value="">Semua</option>
            {Object.entries(AUDIT_TABLE_LABEL).map(([key, label]) => (
              <option key={key} value={key}>
                {label.charAt(0).toUpperCase() + label.slice(1)}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="kedua">
          Tampilkan
        </Button>
      </form>

      {logs.length === 0 ? (
        <EmptyState icon={<ClockCounterClockwise />} title="Belum ada catatan">
          Perubahan akan tercatat di sini secara otomatis.
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis">
          {logs.map((log) => {
            const fields = changedFields(log);
            return (
              <div key={log.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4">
                <p className="angka text-sm text-tinta-2">{formatDateTime(log.created_at)}</p>
                <div className="min-w-0">
                  <p>
                    <span className="font-medium">{log.actor_id ? (actorName.get(log.actor_id) ?? "Pengguna") : "Sistem"}</span>
                    {isRole(log.actor_role) ? <span className="text-tinta-2"> ({ROLE_LABEL[log.actor_role]})</span> : null}{" "}
                    {AUDIT_ACTION_LABEL[log.action] ?? log.action} {AUDIT_TABLE_LABEL[log.table_name] ?? log.table_name}
                  </p>
                  {fields.length > 0 ? (
                    <ul className="mt-1 grid gap-0.5 text-sm text-tinta-2">
                      {fields.slice(0, 4).map((f) => (
                        <li key={f} className="break-words">
                          <span className="font-mono">{f}</span>:{" "}
                          {log.action === "EVENT" ? show(log.new_data?.[f]) : `${show(log.old_data?.[f])} menjadi ${show(log.new_data?.[f])}`}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            );
          })}
        </Sheet>
      )}

      <nav aria-label="Halaman log" className="mt-4 flex justify-between">
        {page > 1 ? (
          <ButtonLink href={pageHref(page - 1)} variant="kedua" size="sm">
            Lebih baru
          </ButtonLink>
        ) : (
          <span />
        )}
        {hasNext ? (
          <ButtonLink href={pageHref(page + 1)} variant="kedua" size="sm">
            Lebih lama
          </ButtonLink>
        ) : null}
      </nav>
    </>
  );
}
