// Aturan username otomatis (US-03, R-01):
//  - siswa ber-NISN: username = NISN
//  - siswa tanpa NISN dan guru: nama depan.nama belakang, huruf kecil tanpa tanda baca
//  - bila sudah dipakai: ditambah angka mulai 2 (najwa.amalia2)

function slugPart(word: string) {
  return word
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function usernameBase(fullName: string) {
  const words = fullName.split(/\s+/).map(slugPart).filter(Boolean);
  const parts = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  // Maksimal 28 huruf agar masih muat angka tambahan (batas username 32)
  const base = parts.join(".").slice(0, 28).replace(/\.$/, "");
  return base.length >= 3 ? base : (base || "akun").padEnd(3, "0");
}

// taken: semua username yang sudah ada (di database dan yang sudah dibagikan di
// impor yang sama). Username yang dipilih langsung ditambahkan ke taken.
export function pickUsername(base: string, taken: Set<string>) {
  let candidate = base;
  for (let n = 2; taken.has(candidate); n++) candidate = `${base}${n}`;
  taken.add(candidate);
  return candidate;
}
