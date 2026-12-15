import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAND, DOMAIN_LIVE, TOKEN, hasGithub } from "../config/brand";

test("identity follows the order: public repository linked, CA TBA, domain live", () => {
  assert.equal(BRAND.name, "QLOCK");
  assert.equal(BRAND.symbol, "$QLOCK");
  assert.equal(BRAND.domain, "useqlock.xyz");
  assert.equal(BRAND.hasX, true);
  assert.equal(BRAND.x, "https://x.com/useqlock_xyz");
  assert.equal(hasGithub, true);
  assert.equal(BRAND.github, "https://github.com/useqlock/useqlock");
  assert.equal(BRAND.ca, "TBA");
  assert.equal(TOKEN.isLive, false);
  assert.equal(DOMAIN_LIVE, true);
});
