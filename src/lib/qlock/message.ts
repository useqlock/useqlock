/*
 * The exact bytes QLOCK signers sign and post. Mirrors QlockRegistry.slhMessage and QlockRegistry.normalize; message.test.ts
 * pins both against hex the contract itself returns in the forge tests (contracts/test/QlockRegistry.t.sol).
 */

export const SLH_TAG = "QLOCK-CA-V1";
export const SLH_SIGNATURE_BYTES = 7856;
export const SLH_PUBLIC_KEY_BYTES = 32;
export const SLH_SECRET_KEY_BYTES = 64;
export const SLH_ALGORITHM = "SLH-DSA-SHA2-128s" as const;

const enc = new TextEncoder();

export function hexToBytes(h: string): Uint8Array {
  const s = h.replace(/^0x/, "");
  if (s.length % 2 || !/^[0-9a-fA-F]*$/.test(s)) throw new Error("bad hex");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(2 * i, 2 * i + 2), 16);
  return out;
}

export function bytesToHex(b: Uint8Array): `0x${string}` {
  let s = "0x";
  for (const x of b) s += x.toString(16).padStart(2, "0");
  return s as `0x${string}`;
}

const isAddr = (a: string) => /^0x[0-9a-fA-F]{40}$/.test(a);

/**
 * abi.encodePacked("QLOCK-CA-V1", uint256 chainId, address registry, address signer, address token): 11 + 32 + 20 + 20 + 20
 * = 103 bytes.
 */
export function slhMessage(p: { chainId: number; registry: string; signer: string; token: string }): Uint8Array {
  if (!isAddr(p.registry) || !isAddr(p.signer) || !isAddr(p.token)) throw new Error("bad address");
  if (!Number.isSafeInteger(p.chainId) || p.chainId <= 0) throw new Error("bad chain id");
  const out = new Uint8Array(103);
  out.set(enc.encode(SLH_TAG), 0);
  out.set(hexToBytes(BigInt(p.chainId).toString(16).padStart(64, "0")), 11);
  out.set(hexToBytes(p.registry), 43);
  out.set(hexToBytes(p.signer), 63);
  out.set(hexToBytes(p.token), 83);
  return out;
}

/**
 * Same rule as QlockRegistry.normalize: strips one leading "@" and surrounding spaces (site only; the contract takes the bare
 * handle), then 1-15 characters of A-Z a-z 0-9 _, lower-cased. Null when the contract would revert.
 */
export function normalizeHandle(input: string): string | null {
  const h = input.trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9_]{1,15}$/.test(h)) return null;
  return h.toLowerCase();
}

/**
 * The text a project posts on X from its official account. Its first line is the proof line the server requires (see
 * xpost.ts); the second line is a suggestion. Addresses are written lower-case so the post reads the same as the check.
 */
export function proofPostText(p: { handle: string; signer: string; registry: string; chainId: number }): string {
  const line = `QLOCK proof | chain ${p.chainId} | registry ${p.registry.toLowerCase()} | signer ${p.signer.toLowerCase()} | handle @${p.handle.toLowerCase()}`;
  return `${line}\nOnly contract addresses announced by this signer on QLOCK are ours.`;
}

/** X post ids are decimal snowflakes that fit in uint64. */
export function parsePostId(input: string): bigint | null {
  const t = input.trim();
  const m = /^(?:https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status(?:es)?\/)?(\d{1,20})(?:[/?#].*)?$/.exec(t);
  if (!m) return null;
  const v = BigInt(m[1]);
  if (v === 0n || v >= 1n << 64n) return null;
  return v;
}

/** Public link to a proof post. X redirects /i/status/<id> to the author's URL, so the handle part is cosmetic. */
export function postUrl(handle: string, postId: bigint | string | number): string {
  return `https://x.com/${handle}/status/${BigInt(postId).toString()}`;
}
