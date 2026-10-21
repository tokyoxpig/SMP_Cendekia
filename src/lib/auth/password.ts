import "server-only";

// R-03: kata sandi awal 8 karakter tanpa karakter yang mirip (0/O, 1/l/I),
// agar mudah dibaca dari kertas dan diketik di HP.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generatePassword(length = 8) {
  // Tolak nilai di atas kelipatan panjang alfabet agar setiap huruf sama peluangnya
  const limit = 256 - (256 % ALPHABET.length);
  let out = "";
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < limit && out.length < length) out += ALPHABET[byte % ALPHABET.length];
    }
  }
  return out;
}
