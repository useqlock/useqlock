import { SLH_ALGORITHM, SLH_PUBLIC_KEY_BYTES, SLH_SECRET_KEY_BYTES, bytesToHex, hexToBytes } from "./message";

/*
 * An SLH-DSA secret key encrypted under a passphrase: PBKDF2-SHA512 (210,000 rounds, 16-byte salt) derives an AES-256-GCM key
 * (12-byte IV). The file holds the public key in the clear so the site can match it with the key on chain without the
 * passphrase. Works in the browser and in Node (WebCrypto). The passphrase is never stored; the secret key exists in memory
 * only while signing.
 */

export const KDF_ROUNDS = 210_000;

export type KeyFile = { v: 1; alg: typeof SLH_ALGORITHM; publicKey: string; salt: string; iv: string; ciphertext: string; createdAt: number };

const enc = new TextEncoder();
const buf = (b: Uint8Array) => b as unknown as BufferSource;

async function aesKey(passphrase: string, salt: Uint8Array, rounds = KDF_ROUNDS) {
  const base = await crypto.subtle.importKey("raw", buf(enc.encode(passphrase)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: buf(salt), iterations: rounds, hash: "SHA-512" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function sealKey(secretKey: Uint8Array, publicKey: Uint8Array, passphrase: string, rounds = KDF_ROUNDS): Promise<KeyFile> {
  if (secretKey.length !== SLH_SECRET_KEY_BYTES || publicKey.length !== SLH_PUBLIC_KEY_BYTES) throw new Error("Wrong key size.");
  if (passphrase.length < 10) throw new Error("Use a passphrase of at least 10 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: buf(iv), additionalData: buf(publicKey) }, await aesKey(passphrase, salt, rounds), buf(secretKey)));
  return { v: 1, alg: SLH_ALGORITHM, publicKey: bytesToHex(publicKey), salt: bytesToHex(salt), iv: bytesToHex(iv), ciphertext: bytesToHex(ct), createdAt: Math.floor(Date.now() / 1000) };
}

/** Decrypts a key file; throws "Wrong passphrase…" when the passphrase (or the file) is wrong. */
export async function openKey(file: KeyFile, passphrase: string, rounds = KDF_ROUNDS): Promise<Uint8Array> {
  if (file.v !== 1 || file.alg !== SLH_ALGORITHM) throw new Error("Not a QLOCK SLH-DSA key file.");
  try {
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: buf(hexToBytes(file.iv)), additionalData: buf(hexToBytes(file.publicKey)) },
      await aesKey(passphrase, hexToBytes(file.salt), rounds),
      buf(hexToBytes(file.ciphertext)),
    );
    return new Uint8Array(pt);
  } catch {
    throw new Error("Wrong passphrase, or the key file was changed.");
  }
}

export function parseKeyFile(text: string): KeyFile {
  const j = JSON.parse(text) as Partial<KeyFile>;
  if (j.v !== 1 || j.alg !== SLH_ALGORITHM || typeof j.publicKey !== "string" || typeof j.salt !== "string" || typeof j.iv !== "string" || typeof j.ciphertext !== "string") throw new Error("Not a QLOCK SLH-DSA key file.");
  if (hexToBytes(j.publicKey).length !== SLH_PUBLIC_KEY_BYTES) throw new Error("The key file's public key has the wrong size.");
  return { v: 1, alg: SLH_ALGORITHM, publicKey: j.publicKey.toLowerCase(), salt: j.salt, iv: j.iv, ciphertext: j.ciphertext, createdAt: Number(j.createdAt ?? 0) };
}
