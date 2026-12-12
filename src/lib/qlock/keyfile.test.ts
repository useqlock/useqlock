import { test } from "node:test";
import assert from "node:assert/strict";
import { bytesToHex } from "./message";
import { openKey, parseKeyFile, sealKey } from "./keyfile";
import { slhKeygen } from "./slh";

test("an encrypted key file opens with the passphrase and only with it (fewer KDF rounds to keep the test fast)", async () => {
  const k = slhKeygen();
  const file = await sealKey(k.secretKey, k.publicKey, "correct horse battery", 1000);
  assert.equal(file.publicKey, bytesToHex(k.publicKey));
  assert.ok(!JSON.stringify(file).includes(bytesToHex(k.secretKey).slice(2, 40)));
  const back = await openKey(parseKeyFile(JSON.stringify(file)), "correct horse battery", 1000);
  assert.equal(bytesToHex(back), bytesToHex(k.secretKey));
  await assert.rejects(openKey(file, "wrong passphrase!!", 1000), /Wrong passphrase/);
  const swapped = { ...file, publicKey: bytesToHex(slhKeygen().publicKey) };
  await assert.rejects(openKey(swapped, "correct horse battery", 1000), /Wrong passphrase/);
  await assert.rejects(sealKey(k.secretKey, k.publicKey, "short"), /at least 10/);
  assert.throws(() => parseKeyFile('{"v":2}'), /Not a QLOCK/);
});
