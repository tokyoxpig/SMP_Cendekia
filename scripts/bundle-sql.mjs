// Menggabungkan semua migrasi menjadi satu berkas untuk ditempel di Supabase SQL Editor.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = "supabase/migrations";
const parts = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => `-- >>> ${f}\n${readFileSync(join(dir, f), "utf8")}`);
writeFileSync("supabase/.bundle.sql", parts.join("\n\n"));
console.log(`Selesai: supabase/.bundle.sql (${parts.length} migrasi). Tempel isinya di SQL Editor lalu Run.`);
