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

test("both X endpoints say the post is gone: not-found at once, no mirror is asked", async () => {
  const asked: string[] = [];
  const f: Fetcher = async (m) => (asked.push(m.name), m.name.startsWith("api.") ? post("project") : { kind: "missing" });
  const r = await checkProof("project", signer, 77n, f);
  assert.equal(r.status, "not-found");
  assert.deepEqual(asked.sort(), ["cdn.syndication.twimg.com", "publish.x.com (embed)"]);
  assert.equal(r.mirror, null);
});

test("one X endpoint says gone and the other is down: still not-found, no mirror", async () => {
  const asked: string[] = [];
  const f: Fetcher = async (m) => (asked.push(m.name), m.name.startsWith("api.") ? post("project") : m.name.startsWith("cdn.") ? { kind: "missing" } : { kind: "down" });
  assert.equal((await checkProof("project", signer, 77n, f)).status, "not-found");
  assert.equal(asked.length, 2);
});

test("both X endpoints unreachable: the mirror answers and the result names it", async () => {
  const asked: string[] = [];
  const f: Fetcher = async (m) => (asked.push(m.name), m.name === "api.fxtwitter.com" ? { ...post("project"), source: m.name } : { kind: "down" });
  const r = await checkProof("project", signer, 77n, f);
  // Read and judged from the mirror; the result names the mirror it came from.
  assert.equal(r.author, "project");
  assert.notEqual(r.status, "unreachable");
  assert.equal(r.mirror, "api.fxtwitter.com");
  assert.deepEqual(r.sources, ["api.fxtwitter.com"]);
  assert.deepEqual(asked, [...asked.slice(0, 2), "api.fxtwitter.com"]);
  assert.equal(asked.length, 3);
});

test("a post from X's own endpoint has no mirror name", async () => {
  const f: Fetcher = async (m) => (m.name.startsWith("cdn.") ? { ...post("project", "9"), source: m.name } : { kind: "down" });
  const r = await checkProof("project", signer, 77n, f);
  assert.equal(r.accountId, "9");
  assert.equal(r.mirror, null);
});

test("with the mainnet registry deployed, a post carrying its proof line is proven and a line naming another registry is not", async () => {
  assert.equal(CONTRACTS.registry, "0xf8dceb20115cddd418602a5b59593ccc4b13e8ca");
  const ok: Fetcher = async (m) => (m.name.startsWith("cdn.") ? { ...post("project", "9"), source: m.name } : { kind: "down" });
  assert.equal((await checkProof("project", signer, 77n, ok)).status, "proven");
  const other = line.replace(CONTRACTS.registry, "0x00000000000000000000000000000000000000bb");
  const bad: Fetcher = async (m) =>
    m.name.startsWith("cdn.") ? { kind: "post" as const, post: { author: "project", text: other, createdAt: 1, id: "77", accountId: "9", edited: false }, source: m.name } : { kind: "down" };
  assert.notEqual((await checkProof("project", signer, 77n, bad)).status, "proven");
});
