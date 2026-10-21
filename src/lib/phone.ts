// Nomor WhatsApp wali disimpan dalam format 62... (TR-13).
// 0812..., +62812..., 62812..., dan spasi/tanda hubung diterima; huruf ditolak.
export function normalizeWa(raw: string): { value: string | null } | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  if (/[^\d\s+().-]/.test(trimmed)) return { error: "Nomor WhatsApp hanya boleh berisi angka." };
  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (!/^62\d{8,13}$/.test(digits)) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890." };
  return { value: digits };
}

// Tautan wa.me membuka percakapan; pesan dan PDF tetap dikirim manual (TR-12)
export function waLink(number: string, text?: string) {
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

// 6281234567890 -> 0812-3456-7890 untuk ditampilkan
export function formatWa(number: string) {
  const local = number.startsWith("62") ? `0${number.slice(2)}` : number;
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}
