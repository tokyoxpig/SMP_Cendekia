#!/bin/sh
# Dijalankan sekali saat volume database masih kosong (docker-entrypoint-initdb.d).
# Membuat role yang dipakai migrasi (anon, authenticated, service_role) dan role
# login aplikasi lms_app: bukan pemilik tabel, tanpa BYPASSRLS, dan hanya boleh
# berganti ke role authenticated di setiap transaksi (TR-04, T-02).
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role lms_app login nobypassrls password '${LMS_APP_PASSWORD}';
grant authenticated to lms_app;
EOSQL
