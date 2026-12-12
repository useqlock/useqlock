import { test } from "node:test";
import assert from "node:assert/strict";
import { encodePacked } from "viem";
import fixture from "../../../contracts/test/fixtures/slh.json" with { type: "json" };
import { bytesToHex, normalizeHandle, parsePostId, postUrl, proofPostText, slhMessage, SLH_TAG } from "./message";
import { judgePost } from "./xpost";

test("slhMessage matches the bytes the contract's slhMessage() builds (fixture shared with forge)", () => {
  const m = slhMessage({ chainId: fixture.chainId, registry: fixture.registry, signer: fixture.signer, token: fixture.token });
  assert.equal(m.length, 103);
  assert.equal(bytesToHex(m), fixture.message);
  const packed = encodePacked(
    ["string", "uint256", "address", "address", "address"],
    [SLH_TAG, BigInt(fixture.chainId), fixture.registry as `0x${string}`, fixture.signer as `0x${string}`, fixture.token as `0x${string}`],
  );
  assert.equal(bytesToHex(m), packed.toLowerCase());
});

test("slhMessage binds chain, registry, signer and token: changing any one changes the bytes", () => {
  const base = { chainId: 4663, registry: fixture.registry, signer: fixture.signer, token: fixture.token };
  const ref = bytesToHex(slhMessage(base));
  for (const alt of [
    { ...base, chainId: 1 },
    { ...base, registry: "0x0000000000000000000000000000000000000001" },
    { ...base, signer: "0x0000000000000000000000000000000000000002" },
    { ...base, token: "0x0000000000000000000000000000000000000003" },
  ])
    assert.notEqual(bytesToHex(slhMessage(alt)), ref);
});

test("normalizeHandle: optional @, spaces trimmed, lower case, 1-15 of A-Z a-z 0-9 _", () => {
  assert.equal(normalizeHandle("@Project_X"), "project_x");
  assert.equal(normalizeHandle("  PROJECT  "), "project");
  assert.equal(normalizeHandle("a"), "a");
  assert.equal(normalizeHandle("abcdefghijklmno"), "abcdefghijklmno");
  assert.equal(normalizeHandle("abcdefghijklmnop"), null);
  assert.equal(normalizeHandle(""), null);
  assert.equal(normalizeHandle("@"), null);
  assert.equal(normalizeHandle("pro ject"), null);
  assert.equal(normalizeHandle("proj-ect"), null);
  assert.equal(normalizeHandle("pröject"), null);
  assert.equal(normalizeHandle("@@project"), null);
});

test("parsePostId accepts x.com / twitter.com status links and bare ids, rejects the rest", () => {
  assert.equal(parsePostId("https://x.com/project/status/1866000000000000000"), 1866000000000000000n);
  assert.equal(parsePostId("https://twitter.com/project/status/20?s=20"), 20n);
  assert.equal(parsePostId("https://mobile.x.com/p/status/20/photo/1"), 20n);
  assert.equal(parsePostId("20"), 20n);
  assert.equal(parsePostId("https://evil.example/project/status/20"), null);
  assert.equal(parsePostId("x.com/project"), null);
  assert.equal(parsePostId("18446744073709551616"), null); // 2^64 does not fit uint64
  assert.equal(parsePostId("18446744073709551615"), 18446744073709551615n);
  assert.equal(postUrl("project", 20n), "https://x.com/project/status/20");
});

test("the suggested proof text passes the server's proof rule for exactly its own claim", () => {
  const claim = { handle: "project", signer: "0x00000000000000000000000000000000000000aa", registry: "0x00000000000000000000000000000000000000bb", chainId: 4663 };
  const text = proofPostText(claim);
  const post = { author: "Project", text, createdAt: 1, id: "1", accountId: "9", edited: false };
  assert.equal(judgePost(post, claim), "proven");
  assert.equal(judgePost(post, { ...claim, signer: "0x00000000000000000000000000000000000000ab" }), "incomplete");
  assert.equal(judgePost(post, { ...claim, registry: "0x00000000000000000000000000000000000000bc" }), "incomplete");
  assert.equal(judgePost(post, { ...claim, chainId: 1 }), "incomplete");
  assert.equal(judgePost(post, { ...claim, handle: "projec" }), "wrong-author");
});
