// Writes contracts/test/fixtures/slh.json: one SLH-DSA-SHA2-128s key from a fixed seed and a deterministic signature over
// QlockRegistry.slhMessage for the addresses the forge tests use. The forge tests announce with it; src/lib/qlock/slh.test.ts
// verifies it with the noble library. Rerun only when the message format changes.
import { writeFileSync } from "node:fs";
import { slh_dsa_sha2_128s } from "@noble/post-quantum/slh-dsa.js";

const FIX = {
  chainId: 4663,
  // Address of the first contract the forge test contract deploys (nonce 1 of 0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496).
  registry: "0x5615deb798bb3e4dfa0139dfa1b3d433cc23b72f",
  signer: "0x000000000000000000000000000000000000a11c",
  token: "0x0000000000000000000000000000000000007070",
};
const hex = (b) => Buffer.from(b).toString("hex");
const msg = Buffer.concat([
  Buffer.from("QLOCK-CA-V1"),
  Buffer.from(BigInt(FIX.chainId).toString(16).padStart(64, "0"), "hex"),
  Buffer.from(FIX.registry.slice(2), "hex"),
  Buffer.from(FIX.signer.slice(2), "hex"),
  Buffer.from(FIX.token.slice(2), "hex"),
]);
const k = slh_dsa_sha2_128s.keygen(new Uint8Array(48).fill(0x51));
const sig = slh_dsa_sha2_128s.sign(msg, k.secretKey, { extraEntropy: false });
if (!slh_dsa_sha2_128s.verify(sig, msg, k.publicKey)) throw new Error("self-check failed");
const out = { ...FIX, seedByte: "0x51", message: `0x${hex(msg)}`, publicKey: `0x${hex(k.publicKey)}`, signature: `0x${hex(sig)}` };
writeFileSync(new URL("../contracts/test/fixtures/slh.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log("message", out.message, "pk", out.publicKey, "sig bytes", sig.length);
