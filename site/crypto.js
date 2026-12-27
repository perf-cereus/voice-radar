// Mã hóa dữ liệu bằng mật khẩu (PBKDF2 + AES-GCM). Chạy được cả trên Node và trình duyệt.
const ITERATIONS = 600_000;
const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
const raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password, salt, iterations, usage) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, [usage]);
}
const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());

export async function encrypt(data, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream("gzip"));
  const key = await deriveKey(password, salt, ITERATIONS, "encrypt");
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, packed));
  return JSON.stringify({ v: 1, iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), body: b64(body) });
}

export async function decrypt(text, password) {
  const p = JSON.parse(text);
  const key = await deriveKey(password, raw(p.salt), p.iterations, "decrypt");
  const packed = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw(p.iv) }, key, raw(p.body)));
  return JSON.parse(new TextDecoder().decode(await pipe(packed, new DecompressionStream("gzip"))));
}
