// Pembantu query kecil di atas pg untuk skrip seed dan CLI, dengan bentuk
// pemanggilan mirip supabase-js: db.from("tabel").select().eq().maybeSingle(),
// insert/update/upsert/delete. Hasilnya { data, error } seperti sebelumnya.
// Terhubung dengan MIGRATION_DATABASE_URL (pemilik tabel) tanpa app.user_id,
// jadi trigger memperlakukannya sebagai konteks sistem.
import pg from "pg";

// Kolom date dibaca sebagai teks "YYYY-MM-DD" (seperti supabase-js), bukan Date
// yang bergantung zona waktu komputer
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export function connect() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) {
    console.error("Isi MIGRATION_DATABASE_URL di .env.local terlebih dahulu.");
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: url });
  const jsonColumns = new Map(); // tabel -> Set kolom json/jsonb

  async function jsonCols(table) {
    if (!jsonColumns.has(table)) {
      const { rows } = await client.query(
        "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and data_type in ('json', 'jsonb')",
        [table],
      );
      jsonColumns.set(table, new Set(rows.map((r) => r.column_name)));
    }
    return jsonColumns.get(table);
  }

  const ident = (name) => `"${String(name).replace(/"/g, '""')}"`;

  class Query {
    constructor(table) {
      this.table = table;
      this.kind = "select";
      this.columns = "*";
      this.filters = [];
      this.params = [];
      this.orderBy = [];
      this.limitN = null;
      this.mode = "many";
      this.returning = null;
    }
    param(v) {
      this.params.push(v);
      return `$${this.params.length}`;
    }
    select(cols = "*") {
      if (this.kind === "select") this.columns = cols;
      else this.returning = cols;
      return this;
    }
    eq(col, v) {
      this.filters.push(`${ident(col)} = ${this.param(v)}`);
      return this;
    }
    neq(col, v) {
      this.filters.push(`${ident(col)} <> ${this.param(v)}`);
      return this;
    }
    in(col, list) {
      this.filters.push(`${ident(col)} = any(${this.param(list)})`);
      return this;
    }
    is(col, v) {
      this.filters.push(`${ident(col)} is ${v === null ? "null" : v ? "true" : "false"}`);
      return this;
    }
    order(col, opts = {}) {
      this.orderBy.push(`${ident(col)} ${opts.ascending === false ? "desc" : "asc"}`);
      return this;
    }
    limit(n) {
      this.limitN = n;
      return this;
    }
    maybeSingle() {
      this.mode = "maybe";
      return this;
    }
    single() {
      this.mode = "single";
      return this;
    }
    insert(rows) {
      this.kind = "insert";
      this.rows = Array.isArray(rows) ? rows : [rows];
      return this;
    }
    upsert(rows, opts = {}) {
      this.kind = "upsert";
      this.rows = Array.isArray(rows) ? rows : [rows];
      this.conflict = opts.onConflict;
      this.ignore = Boolean(opts.ignoreDuplicates);
      return this;
    }
    update(values) {
      this.kind = "update";
      this.values = values;
      return this;
    }
    delete() {
      this.kind = "delete";
      return this;
    }
    where() {
      return this.filters.length ? ` where ${this.filters.join(" and ")}` : "";
    }
    async sql() {
      const json = await jsonCols(this.table);
      const val = (col, v) => (json.has(col) && v !== null && v !== undefined ? JSON.stringify(v) : v);
      const t = `public.${ident(this.table)}`;
      if (this.kind === "select") {
        let q = `select ${this.columns} from ${t}${this.where()}`;
        if (this.orderBy.length) q += ` order by ${this.orderBy.join(", ")}`;
        if (this.limitN !== null) q += ` limit ${Number(this.limitN)}`;
        return q;
      }
      if (this.kind === "insert" || this.kind === "upsert") {
        const cols = [...new Set(this.rows.flatMap((r) => Object.keys(r)))];
        const tuples = this.rows.map((r) => `(${cols.map((c) => (c in r ? this.param(val(c, r[c])) : "default")).join(", ")})`);
        let q = `insert into ${t} (${cols.map(ident).join(", ")}) values ${tuples.join(", ")}`;
        if (this.kind === "upsert") {
          const keys = this.conflict.split(",").map((k) => k.trim());
          const rest = cols.filter((c) => !keys.includes(c));
          q += ` on conflict (${keys.map(ident).join(", ")}) `;
          q += this.ignore || !rest.length ? "do nothing" : `do update set ${rest.map((c) => `${ident(c)} = excluded.${ident(c)}`).join(", ")}`;
        }
        return q + (this.returning ? ` returning ${this.returning}` : "");
      }
      if (this.kind === "update") {
        const sets = Object.entries(this.values).map(([c, v]) => `${ident(c)} = ${this.param(val(c, v))}`);
        // Parameter filter sudah dibuat lebih dulu; nomor parameter tetap urut
        return `update ${t} set ${sets.join(", ")}${this.where()}` + (this.returning ? ` returning ${this.returning}` : "");
      }
      return `delete from ${t}${this.where()}`;
    }
    async run() {
      try {
        const { rows } = await client.query(await this.sql(), this.params);
        if (this.mode === "maybe") return { data: rows[0] ?? null, error: null };
        if (this.mode === "single") return rows[0] ? { data: rows[0], error: null } : { data: null, error: { message: "baris tidak ditemukan" } };
        return { data: this.kind === "select" || this.returning ? rows : null, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message, code: e.code } };
      }
    }
    then(resolve, reject) {
      return this.run().then(resolve, reject);
    }
  }

  return {
    client,
    connect: () => client.connect(),
    end: () => client.end(),
    from: (table) => new Query(table),
    query: (sql, params) => client.query(sql, params),
  };
}
