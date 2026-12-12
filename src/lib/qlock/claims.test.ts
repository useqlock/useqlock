import { test } from "node:test";
import assert from "node:assert/strict";
import { claimGroup, groupClaims, unprovenLabel } from "./claims";
import type { ProofStatus } from "./xpost";

test("proven claims come first, then unproven, then unreadable, then retired; oldest first inside a group", () => {
  const rows = [
    { id: 1, retiredAt: 0 },
    { id: 2, retiredAt: 0 },
    { id: 3, retiredAt: 99 },
    { id: 4, retiredAt: 0 },
    { id: 5, retiredAt: 0 },
    { id: 6, retiredAt: 0 },
  ];
  const st: Record<number, ProofStatus> = { 1: "no-post", 2: "proven", 3: "proven", 4: "unreachable", 5: "wrong-author", 6: "proven" };
  const g = groupClaims(rows, (r) => st[r.id]);
  assert.deepEqual(g.proven.map((r) => r.id), [2, 6]);
  assert.deepEqual(g.unproven.map((r) => r.id), [1, 5]);
  assert.deepEqual(g.unreachable.map((r) => r.id), [4]);
  assert.deepEqual(g.retired.map((r) => r.id), [3]);
});

test("every non-proven status of an active claim is never grouped as proven", () => {
  for (const s of ["wrong-author", "incomplete", "no-post", "not-found"] as const) assert.equal(claimGroup({ retiredAt: 0 }, s), "unproven");
  assert.equal(claimGroup({ retiredAt: 0 }, "unreachable"), "unreachable");
  assert.equal(claimGroup({ retiredAt: 0 }, undefined), "unreachable");
  assert.equal(claimGroup({ retiredAt: 5 }, "proven"), "retired");
});

test("the red label names the handle and says the claim is not linked", () => {
  assert.equal(unprovenLabel("proj", 1), "This address claims @proj but has NO valid X proof: not linked to the account.");
  assert.match(unprovenLabel("proj", 2), /^These 2 addresses claim @proj but have NO valid X proof/);
});
