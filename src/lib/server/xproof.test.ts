import { test } from "node:test";
import assert from "node:assert/strict";
import { checkProof, type Fetcher } from "./xproof";
import { CONTRACTS } from "@/config/contracts";

const signer = "0x00000000000000000000000000000000000000aa";
const line = `QLOCK proof | chain 4663 | registry ${CONTRACTS.registry || "0x"} | signer ${signer} | handle @project`;
const post = (author: string, accountId: string | null = null) => ({ kind: "post" as const, post: { author, text: line, createdAt: 1, id: "77", accountId, edited: false }, source: "x" });

test("no post id: no-post without any request", async () => {
  let calls = 0;
  const f: Fetcher = async () => (calls++, { kind: "down" });
  assert.equal((await checkProof("project", signer, 0n, f)).status, "no-post");
  assert.equal(calls, 0);
});

test("the two X endpoints are asked first; mirrors only when neither answered", async () => {
  const asked: string[] = [];
  const f: Fetcher = async (m) => (asked.push(m.name), m.name.startsWith("cdn.") ? post("project", "9") : { kind: "down" });
  const r = await checkProof("project", signer, 77n, f);
  assert.deepEqual(asked.sort(), ["cdn.syndication.twimg.com", "publish.x.com (embed)"]);
  assert.equal(r.accountId, "9");
  assert.equal(r.postUrl, "https://x.com/project/status/77");
  const asked2: string[] = [];
  const g: Fetcher = async (m) => (asked2.push(m.name), { kind: "down" });
  assert.equal((await checkProof("project", signer, 77n, g)).status, "unreachable");
  assert.equal(asked2.length, 4);
});

test("two sources naming different authors fail the claim; deleted posts are not-found", async () => {
  const f: Fetcher = async (m) => (m.name.startsWith("cdn.") ? post("project") : post("someoneelse"));
  assert.equal((await checkProof("project", signer, 77n, f)).status, "wrong-author");
  const g: Fetcher = async () => ({ kind: "missing" });
  assert.equal((await checkProof("project", signer, 77n, g)).status, "not-found");
});
