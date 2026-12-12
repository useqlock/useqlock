import { slh_dsa_sha2_128s } from "@noble/post-quantum/slh-dsa.js";
import { SLH_PUBLIC_KEY_BYTES, SLH_SIGNATURE_BYTES } from "./message";

/*
 * SLH-DSA-SHA2-128s (NIST FIPS 205) from the noble post-quantum library (MIT, github.com/paulmillr/noble-post-quantum),
 * pure interface, empty context. Runs wherever it is called: in the visitor's browser on the site, in Node in the tests.
 * The EVM never runs this; QlockRegistry only stores the public key and the signature's hash.
 */

export function slhKeygen(seed?: Uint8Array) {
  const k = slh_dsa_sha2_128s.keygen(seed);
  return { publicKey: k.publicKey, secretKey: k.secretKey };
}

/** Signs with fresh randomness unless `deterministic` (used only by the tests to reproduce fixtures). */
export function slhSign(message: Uint8Array, secretKey: Uint8Array, deterministic = false): Uint8Array {
  return slh_dsa_sha2_128s.sign(message, secretKey, deterministic ? { extraEntropy: false } : undefined);
}

/** False for any malformed input as well as for a signature that does not verify (never throws). */
export function slhVerify(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean {
  if (signature.length !== SLH_SIGNATURE_BYTES || publicKey.length !== SLH_PUBLIC_KEY_BYTES) return false;
  try {
    return slh_dsa_sha2_128s.verify(signature, message, publicKey);
  } catch {
    return false;
  }
}
