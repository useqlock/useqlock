import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NEW_KEY_WINDOW, TAKEOVER_ANSWER } from "./copy";
import { hoursAgo, NEW_KEY_HOURS, verdict, type ClaimRow } from "./verdict";

test("docs new-key window is read from NEW_KEY_HOURS", () => {
  assert.equal(NEW_KEY_WINDOW, `${NEW_KEY_HOURS} hours`);
  assert.ok(TAKEOVER_ANSWER.includes(`less than ${NEW_KEY_WINDOW} old`));
  const docs = readFileSync(new URL("../../app/docs/page.tsx", import.meta.url), "utf8");
  assert.ok(docs.includes("TAKEOVER_ANSWER") && docs.includes("{NEW_KEY_WINDOW}"), "docs page uses the shared window");
  assert.doesNotMatch(docs, /\b\d+\s*(days?|hours?)\s+old\b/, "no hard-coded key-age window in the docs page");
});

test("the window in words matches what the check actually warns about", () => {
  const now = 2_000_000_000;
  const row = (registeredAt: number): ClaimRow => ({ id: 1, signer: `0x${"1".padStart(40, "0")}`, registeredAt, retiredAt: 0, proofPostId: "1", announcement: { active: true, version: 1, announcedAt: registeredAt, slhSignatureHash: "0x" } });
  const just = verdict([row(now - NEW_KEY_HOURS * 3600 + 60)], { 1: "proven" }, now);
  const past = verdict([row(now - NEW_KEY_HOURS * 3600 - 60)], { 1: "proven" }, now);
  assert.ok(just.warnings.some((w) => w.includes("was registered")));
  assert.ok(!past.warnings.some((w) => w.includes("was registered")));
  assert.equal(typeof hoursAgo(now, now), "string");
});
