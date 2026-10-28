import { defineConfig } from "prisma/config";

// Prisma tidak memuat .env otomatis. Perintah migrasi dan introspeksi memakai
// kredensial pemilik tabel (MIGRATION_DATABASE_URL), terpisah dari kredensial
// aplikasi (DATABASE_URL) yang tunduk pada RLS (TR-04).
try {
  process.loadEnvFile(".env.local");
} catch {
  // Di server/Docker variabel sudah diisi lingkungan
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.MIGRATION_DATABASE_URL ?? "" },
});
