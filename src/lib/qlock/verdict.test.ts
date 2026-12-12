import { test } from "node:test";
import assert from "node:assert/strict";
import { hoursAgo, proofOrder, sameSymbol, verdict, type ClaimRow } from "./verdict";
import type { ProofStatus } from "./xpost";

const NOW = 2_000_000_000;
const row = (id: number, o: Partial<ClaimRow> & { active?: boolean; version?: number } = {}): ClaimRow => ({
  id,
  signer: `0x${id.toString(16).padStart(40, "0")}`,
  registeredAt: NOW - 30 * 86_400,
  retiredAt: 0,
  proofPostId: "1",
  announcement: { active: o.active ?? false, version: o.version ?? (o.active ? 1 : 0), announcedAt: NOW - 86_400, slhSignatureHash: "0x" },
  ...o,
});
const P = (m: Record<number, ProofStatus>) => m;

test("a registrant without a valid X proof never makes a CA 'signed', and is flagged in red", () => {
  const v = verdict([row(1, { active: true })], P({ 1: "no-post" }), NOW);
  assert.equal(v.kind, "no-proven-signer");
  assert.equal(v.signedBy.length, 0);
  assert.equal(v.unprovenAnnounced.length, 1);
  assert.match(v.warnings[0], /NO valid X proof/);
  for (const s of ["wrong-author", "incomplete", "not-found", "unreachable"] as ProofStatus[]) assert.notEqual(verdict([row(1, { active: true })], P({ 1: s }), NOW).kind, "signed");
});

test("same handle, two registrants: the proven one decides, the unproven impostor is listed apart", () => {
  const rows = [row(1, { active: false }), row(2, { active: true })];
  const v = verdict(rows, P({ 1: "proven", 2: "incomplete" }), NOW);
  assert.equal(v.kind, "not-signed");
  assert.equal(v.unprovenAnnounced[0].id, 2);
  const w = verdict([row(1, { active: true }), row(2, { active: true })], P({ 1: "proven", 2: "wrong-author" }), NOW);
  assert.equal(w.kind, "signed");
  assert.equal(w.signedBy[0].id, 1);
  assert.equal(w.unprovenAnnounced[0].id, 2);
});

test("revoke then re-announce: version history decides revoked vs signed", () => {
  assert.equal(verdict([row(1, { active: false, version: 1 })], P({ 1: "proven" }), NOW).kind, "revoked");
  assert.equal(verdict([row(1, { active: true, version: 2 })], P({ 1: "proven" }), NOW).kind, "signed");
});

test("retired claims never count, even when proven and announced", () => {
  const v = verdict([row(1, { active: true, retiredAt: NOW - 10 })], P({ 1: "proven" }), NOW);
  assert.notEqual(v.kind, "signed");
  assert.ok(v.warnings.some((w) => /retired/i.test(w)));
});

test("key younger than 72 hours and several proven keys are warned about", () => {
  const v = verdict([row(1, { active: true, registeredAt: NOW - 5 * 3600 })], P({ 1: "proven" }), NOW);
  assert.ok(v.warnings.some((w) => w.includes("5 hours ago")));
  assert.equal(verdict([row(1, { active: true, registeredAt: NOW - 73 * 3600 })], P({ 1: "proven" }), NOW).warnings.length, 0);
  const two = verdict([row(1, { active: true }), row(2)], P({ 1: "proven", 2: "proven" }), NOW);
  assert.ok(two.warnings.some((w) => w.startsWith("2 different signer keys")));
  assert.equal(hoursAgo(NOW, NOW - 100), "less than an hour ago");
  assert.equal(hoursAgo(NOW, NOW - 3 * 86_400), "3 days ago");
});

test("no claims, and unknown when X could not be read", () => {
  assert.equal(verdict([], {}, NOW).kind, "no-claims");
  assert.equal(verdict([row(1)], P({ 1: "unreachable" }), NOW).kind, "unknown");
});

test("proofOrder: active, announced and post-carrying claims are checked first; spam cannot push them out", () => {
  const spam = Array.from({ length: 60 }, (_, i) => row(i + 1, { proofPostId: "0" }));
  const real = row(99, { active: true });
  const order = proofOrder([...spam, real], 40);
  assert.equal(order.length, 40);
  assert.equal(order[0].id, 99);
});

test("sameSymbol ignores case, spaces and invisible characters", () => {
  assert.equal(sameSymbol(" nvda ", "NVDA"), true);
  assert.equal(sameSymbol("NV​DA", "NVDA"), true);
  assert.equal(sameSymbol("NVDA", "NVDAX"), false);
  assert.equal(sameSymbol(null, "NVDA"), false);
});
