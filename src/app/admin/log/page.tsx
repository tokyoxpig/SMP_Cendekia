import type { Metadata } from "next";
import { ClockCounterClockwise } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { EmptyState, PageHeader, Sheet } from "@/components/ui/misc";
import { Field, Input, Select } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { namesById } from "@/lib/data/queries";
import { AUDIT_ACTION_LABEL, AUDIT_FIELD_LABEL, AUDIT_TABLE_LABEL } from "@/lib/audit-labels";
import { formatDateTime } from "@/lib/format";
import { actorRoleLabel, superAdminIds } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Log perubahan" };

const PAGE_SIZE = 50;
const HIDDEN_KEYS = new Set(["updated_at", "created_at", "id"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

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

// Kolom yang ditampilkan: yang berubah (UPDATE), isi baris baru (INSERT),
// isi baris yang dihapus (DELETE), atau rincian event aplikasi (EVENT)
function shownFields(log: Log) {
  const data = log.action === "DELETE" ? log.old_data : log.new_data;
  if (!data) return [];
  const keys = Object.keys(data).filter((k) => !HIDDEN_KEYS.has(k));
  // Catatan masuk aplikasi: username sudah terbaca dari nama pelaku; IP hanya bila ada
  if (log.table_name === "login") return keys.filter((k) => k === "ip" && data.ip && data.ip !== "-");
  if (log.action !== "UPDATE") return keys;
  return keys.filter((k) => JSON.stringify(log.old_data?.[k]) !== JSON.stringify(log.new_data?.[k]));
}

// ID di log diterjemahkan ke nama orang, kelas, mapel, atau ruang mapel (US-25).
// Hanya data yang boleh dibaca Admin; ID lain tetap tampil apa adanya.
async function resolveNames(ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map<string, string>();
  const [people, [classes, subjects, assignments, tasks, quizzes, meetings]] = await Promise.all([
    namesById(unique),
    db((tx) =>
      Promise.all([
        tx.classes.findMany({ where: { id: { in: unique } }, select: { id: true, nama: true } }),
        tx.subjects.findMany({ where: { id: { in: unique } }, select: { id: true, nama: true } }),
        tx.teaching_assignments.findMany({
          where: { id: { in: unique } },
          select: { id: true, classes: { select: { nama: true } }, subjects: { select: { nama: true } } },
        }),
        tx.tasks.findMany({ where: { id: { in: unique } }, select: { id: true, title: true } }),
        tx.quizzes.findMany({ where: { id: { in: unique } }, select: { id: true, title: true } }),
        tx.meetings.findMany({
          where: { id: { in: unique } },
          select: { id: true, number: true, teaching_assignments: { select: { classes: { select: { nama: true } }, subjects: { select: { nama: true } } } } },
        }),
      ]),
    ),
  ]);
  const names = new Map(people);
  for (const c of classes) names.set(c.id, `kelas ${c.nama}`);
  for (const s of subjects) names.set(s.id, s.nama);
  for (const a of assignments) names.set(a.id, `${a.subjects.nama} ${a.classes.nama}`);
  for (const t of tasks) names.set(t.id, `tugas "${t.title}"`);
  for (const q of quizzes) names.set(q.id, `kuis "${q.title}"`);
  for (const m of meetings) names.set(m.id, `pertemuan ${m.number} ${m.teaching_assignments.subjects.nama} ${m.teaching_assignments.classes.nama}`);
  return names;
}

function idsIn(log: Log) {
  const values: unknown[] = [...(log.record_id?.split(":") ?? [])];
  for (const k of shownFields(log)) values.push(log.old_data?.[k], log.new_data?.[k]);
  return values.filter((v): v is string => typeof v === "string" && UUID.test(v));
}

function show(value: unknown, names: Map<string, string>) {
  if (value === null || value === undefined) return "kosong";
  if (value === true) return "ya";
  if (value === false) return "tidak";
  if (typeof value === "string" && names.has(value)) return names.get(value)!;
  if (typeof value === "string" && TIMESTAMP.test(value)) return formatDateTime(value);
  if (Array.isArray(value)) return value.join(", ");
  const s = typeof value === "string" ? value : JSON.stringify(value);
  return s.length > 40 ? `${s.slice(0, 40)}...` : s;
}

// Tanggal di saringan dibaca sebagai hari kalender WIB
const wibStart = (d: string) => new Date(`${d}T00:00:00+07:00`);

// Log audit sesuai TR-04 (UU PDP Pasal 31): siapa mengubah apa dan kapan.
// Hanya bisa dibaca; tidak ada tombol atau aksi untuk mengubah maupun menghapus.
export default async function AuditLogPage({ searchParams }: PageProps<"/admin/log">) {
  await requireRole("admin");
  const params = await searchParams;
  const pick = (key: string) => (typeof params[key] === "string" ? (params[key] as string).trim() : "");
  const table = Object.hasOwn(AUDIT_TABLE_LABEL, pick("tabel")) ? pick("tabel") : "";
  const action = Object.hasOwn(AUDIT_ACTION_LABEL, pick("aksi")) ? pick("aksi") : "";
  const from = DATE.test(pick("dari")) ? pick("dari") : "";
  const to = DATE.test(pick("sampai")) ? pick("sampai") : "";
  const actor = pick("pelaku").slice(0, 60);
  const page = Math.max(1, Number(params.hal) || 1);

  // Pelaku dicari dari nama atau username; "sistem" = tanpa pelaku (seed, skrip, login gagal)
  let actorFilter: { actor_id: null } | { actor_id: { in: string[] } } | null = null;
  if (actor) {
    if (actor.toLowerCase() === "sistem") actorFilter = { actor_id: null };
    else {
      const found = await db((tx) =>
        tx.profiles.findMany({
          where: { OR: [{ full_name: { contains: actor, mode: "insensitive" } }, { username: { contains: actor, mode: "insensitive" } }] },
          select: { id: true },
          take: 200,
        }),
      );
      actorFilter = { actor_id: { in: found.map((p) => p.id) } };
    }
  }
  const createdAt = {
    ...(from ? { gte: wibStart(from) } : {}),
    ...(to ? { lt: new Date(wibStart(to).getTime() + 86_400_000) } : {}),
  };

  const all = (await db((tx) =>
    tx.audit_logs.findMany({
      where: {
        ...(table ? { table_name: table } : {}),
        ...(action ? { action } : {}),
        ...(from || to ? { created_at: createdAt } : {}),
        ...(actorFilter ?? {}),
      },
      select: { id: true, table_name: true, record_id: true, action: true, old_data: true, new_data: true, actor_id: true, actor_role: true, created_at: true },
      orderBy: { created_at: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    }),
  )) as unknown as Log[];
  const logs = all.slice(0, PAGE_SIZE);
  const hasNext = all.length > PAGE_SIZE;

  const actorIds = logs.map((l) => l.actor_id).filter((x): x is string => !!x);
  const [names, supers] = await Promise.all([resolveNames([...actorIds, ...logs.flatMap(idsIn)]), superAdminIds(actorIds)]);

  const filters = { tabel: table, aksi: action, dari: from, sampai: to, pelaku: actor };
  const pageHref = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v) sp.set(k, v);
    if (p > 1) sp.set("hal", String(p));
    const s = sp.toString();
    return s ? `/admin/log?${s}` : "/admin/log";
  };
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader
        title="Log perubahan"
        description="Setiap perubahan data master, nilai, dan presensi tercatat beserta pelaku dan waktunya (WIB). Log tidak bisa diubah atau dihapus."
      />
      <form className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end">
        <Field label="Dari tanggal" htmlFor="dari">
          <Input id="dari" name="dari" type="date" defaultValue={from} />
        </Field>
        <Field label="Sampai tanggal" htmlFor="sampai">
          <Input id="sampai" name="sampai" type="date" defaultValue={to} />
        </Field>
        <Field label="Pelaku" htmlFor="pelaku">
          <Input id="pelaku" name="pelaku" defaultValue={actor} placeholder="Nama, username, atau sistem" />
        </Field>
        <Field label="Aksi" htmlFor="aksi">
          <Select id="aksi" name="aksi" defaultValue={action}>
            <option value="">Semua</option>
            {Object.entries(AUDIT_ACTION_LABEL).map(([key, label]) => (
              <option key={key} value={key}>
                {label.charAt(0).toUpperCase() + label.slice(1)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Jenis data" htmlFor="tabel">
          <Select id="tabel" name="tabel" defaultValue={table}>
            <option value="">Semua</option>
            {Object.entries(AUDIT_TABLE_LABEL).map(([key, label]) => (
              <option key={key} value={key}>
                {label.charAt(0).toUpperCase() + label.slice(1)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex gap-2">
          <Button type="submit" variant="kedua">
            Saring
          </Button>
          {filtered ? (
            <ButtonLink href="/admin/log" variant="polos">
              Hapus saringan
            </ButtonLink>
          ) : null}
        </div>
      </form>

      {logs.length === 0 ? (
        <EmptyState icon={<ClockCounterClockwise />} title={filtered ? "Tidak ada catatan yang cocok" : "Belum ada catatan"}>
          {filtered ? "Ubah atau hapus saringan untuk melihat catatan lain." : "Perubahan akan tercatat di sini secara otomatis."}
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis">
          {logs.map((log) => {
            const fields = shownFields(log);
            const record = (log.record_id?.split(":") ?? []).map((part) => names.get(part)).filter(Boolean);
            return (
              <div key={log.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4">
                <p className="angka text-sm text-tinta-2">{formatDateTime(log.created_at)}</p>
                <div className="min-w-0">
                  <p>
                    <span className="font-medium">{log.actor_id ? (names.get(log.actor_id) ?? "Pengguna") : "Sistem"}</span>
                    {actorRoleLabel(log.actor_id, log.actor_role, supers) ? (
                      <span className="text-tinta-2"> ({actorRoleLabel(log.actor_id, log.actor_role, supers)})</span>
                    ) : null}{" "}
                    {log.table_name === "login"
                      ? "masuk ke aplikasi"
                      : `${AUDIT_ACTION_LABEL[log.action] ?? log.action} ${AUDIT_TABLE_LABEL[log.table_name] ?? log.table_name}`}
                    {record.length && log.table_name !== "login" ? <span className="text-tinta-2">: {record.join(" · ")}</span> : null}
                  </p>
                  {fields.length > 0 ? (
                    <ul className="mt-1 grid gap-0.5 text-sm text-tinta-2">
                      {fields.slice(0, 6).map((f) => (
                        <li key={f} className="break-words">
                          <span className="font-medium text-tinta">{AUDIT_FIELD_LABEL[f] ?? f.replace(/_/g, " ")}</span>:{" "}
                          {log.action === "UPDATE"
                            ? `${show(log.old_data?.[f], names)} menjadi ${show(log.new_data?.[f], names)}`
                            : show((log.action === "DELETE" ? log.old_data : log.new_data)?.[f], names)}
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
