import { test } from "node:test";
import assert from "node:assert/strict";
import { slh_dsa_sha2_128s } from "@noble/post-quantum/slh-dsa.js";
import kat from "./kat/slh-dsa-sha2-128s.json" with { type: "json" };
import fixture from "../../../contracts/test/fixtures/slh.json" with { type: "json" };
import { bytesToHex, hexToBytes, slhMessage, SLH_SIGNATURE_BYTES } from "./message";
import { slhKeygen, slhSign, slhVerify } from "./slh";

const ctx = (c: string) => ({ context: hexToBytes(c) });

test("NIST ACVP keyGen vectors: seed (skSeed ‖ skPrf ‖ pkSeed) gives the expected keys", () => {
  assert.ok(kat.keyGen.length >= 10);
  for (const v of kat.keyGen) {
    const k = slh_dsa_sha2_128s.keygen(hexToBytes(`${v.skSeed}${v.skPrf}${v.pkSeed}`));
    assert.equal(bytesToHex(k.publicKey).slice(2), v.pk.toLowerCase(), `keyGen tcId ${v.tcId}`);
    assert.equal(bytesToHex(k.secretKey).slice(2), v.sk.toLowerCase(), `keyGen tcId ${v.tcId}`);
  }
});

test("NIST ACVP sigVer vectors: accepted and rejected exactly as the vector set says", () => {
  let pass = 0;
  for (const v of kat.sigVer) {
    let ok = false;
    try {
      ok = slh_dsa_sha2_128s.verify(hexToBytes(v.signature), hexToBytes(v.message), hexToBytes(v.pk), ctx(v.context ?? ""));
    } catch {
      ok = false;
    }
    assert.equal(ok, v.testPassed, `sigVer tcId ${v.tcId}: ${v.reason}`);
    if (ok) pass++;
  }
  assert.ok(pass >= 1 && pass < kat.sigVer.length);
});

test("NIST ACVP deterministic sigGen vectors reproduce byte for byte", () => {
  for (const v of kat.sigGenDeterministic) {
    const sig = slh_dsa_sha2_128s.sign(hexToBytes(v.message), hexToBytes(v.sk), { ...ctx(v.context ?? ""), extraEntropy: false });
    assert.equal(bytesToHex(sig).slice(2), v.signature.toLowerCase(), `sigGen tcId ${v.tcId}`);
  }
});

test("the forge fixture's signature verifies over the shared message and fails when anything changes", () => {
  const msg = hexToBytes(fixture.message);
  const sig = hexToBytes(fixture.signature);
  const pk = hexToBytes(fixture.publicKey);
  assert.equal(sig.length, SLH_SIGNATURE_BYTES);
  assert.equal(slhVerify(sig, msg, pk), true);
  const otherToken = slhMessage({ chainId: fixture.chainId, registry: fixture.registry, signer: fixture.signer, token: "0x0000000000000000000000000000000000007071" });
  assert.equal(slhVerify(sig, otherToken, pk), false);
  const flipped = sig.slice();
  flipped[100] ^= 1;
  assert.equal(slhVerify(flipped, msg, pk), false);
  assert.equal(slhVerify(sig.slice(0, 7855), msg, pk), false);
  assert.equal(slhVerify(sig, msg, pk.slice(0, 31)), false);
});

test("a fresh random key signs and verifies; another key does not verify it", () => {
  const a = slhKeygen();
  const b = slhKeygen();
  const msg = slhMessage({ chainId: 4663, registry: fixture.registry, signer: fixture.signer, token: fixture.token });
  const sig = slhSign(msg, a.secretKey);
  assert.equal(slhVerify(sig, msg, a.publicKey), true);
  assert.equal(slhVerify(sig, msg, b.publicKey), false);
  assert.notEqual(bytesToHex(a.publicKey), bytesToHex(b.publicKey));
});
