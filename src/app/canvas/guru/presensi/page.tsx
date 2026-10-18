"use client";

import { useState } from "react";
import { CalendarCheck, Check, FloppyDisk } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";
import { Field, Input, Select } from "@/components/ui/field";
import { cn } from "@/lib/cn";

type Status = "Hadir" | "Sakit" | "Izin" | "Alpa";
const STATUS: Status[] = ["Hadir", "Sakit", "Izin", "Alpa"];
const TONE: Record<Status, string> = {
  Hadir: "bg-sukses-muda text-sukses border-sukses",
  Sakit: "bg-stabilo-muda text-tinta border-(--grafik-sakit)",
  Izin: "bg-biru-muda text-biru border-biru",
  Alpa: "bg-merah-muda text-merah border-merah",
};

const SISWA = [
  "Ahmad Rizki",
  "Aisha Nabila",
  "Bayu Pratama",
  "Dewi Safitri",
  "Fikri Maulana",
  "Gita Ayu Lestari",
  "Hafiz Alfarizi",
];

export default function CanvasGuruPresensi() {
  const [presensi, setPresensi] = useState<Record<string, Status>>(
    Object.fromEntries(SISWA.map((s) => [s, "Hadir" as Status])),
  );

  const set = (nama: string, status: Status) => setPresensi((p) => ({ ...p, [nama]: status }));
  const semuaHadir = Object.values(presensi).every((v) => v === "Hadir");

  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<CalendarCheck weight="fill" aria-hidden />}
        title="Presensi"
        description="Matematika · VII-A"
        crumbs={[{ label: "Beranda", href: "/canvas/guru" }, { label: "Presensi" }]}
      />

      <Sheet className="grid gap-4 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Mata pelajaran" htmlFor="mapel">
            <Select id="mapel" defaultValue="mtk">
              <option value="mtk">Matematika</option>
            </Select>
          </Field>
          <Field label="Kelas" htmlFor="kelas">
            <Select id="kelas" defaultValue="viia">
              <option value="viia">VII-A</option>
              <option value="viib">VII-B</option>
            </Select>
          </Field>
          <Field label="Tanggal" htmlFor="tanggal">
            <Input id="tanggal" type="date" defaultValue="2026-10-18" />
          </Field>
        </div>
      </Sheet>

      <Panel
        title={`Daftar siswa (${SISWA.length})`}
        action={
          <Button
            variant="kedua"
            size="sm"
            onClick={() => setPresensi(Object.fromEntries(SISWA.map((s) => [s, "Hadir" as Status])))}
            disabled={semuaHadir}
          >
            <Check aria-hidden className="size-4" /> Tandai semua hadir
          </Button>
        }
      >
        <ul className="grid gap-2">
          {SISWA.map((nama, i) => (
            <li
              key={nama}
              className="grid items-center gap-3 rounded-kontrol border border-garis bg-lembar p-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto]"
            >
              <span className="angka hidden text-sm text-tinta-2 sm:block">{String(i + 1).padStart(3, "0")}</span>
              <span className="font-medium text-tinta">{nama}</span>
              <div className="flex flex-wrap gap-2">
                {STATUS.map((s) => {
                  const aktif = presensi[nama] === s;
                  return (
                    <button
                      key={s}
                      onClick={() => set(nama, s)}
                      aria-pressed={aktif}
                      className={cn(
                        "min-h-11 min-w-20 rounded-kontrol border px-3 text-sm font-medium transition-colors",
                        aktif ? TONE[s] : "border-garis bg-lembar text-tinta-2 hover:border-garis-kuat hover:text-tinta",
                      )}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex items-center justify-between border-t border-garis pt-4">
          <p className="text-sm text-tinta-2">
            Ringkasan:{" "}
            {STATUS.map((s) => `${presensi ? Object.values(presensi).filter((v) => v === s).length : 0} ${s}`).join(" · ")}
          </p>
          <Button>
            <FloppyDisk aria-hidden weight="fill" className="size-4" /> Simpan presensi
          </Button>
        </div>
      </Panel>
    </div>
  );
}
