import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAND, DOMAIN_LIVE, TOKEN, hasGithub } from "../config/brand";

test("identity follows the order: no X, no public repository, CA TBA, domain not live yet", () => {
  assert.equal(BRAND.name, "QLOCK");
  assert.equal(BRAND.symbol, "$QLOCK");
  assert.equal(BRAND.domain, "useqlock.xyz");
  assert.equal(BRAND.hasX, false);
  assert.equal(BRAND.x, "");
  assert.equal(hasGithub, false);
  assert.equal(BRAND.ca, "TBA");
  assert.equal(TOKEN.isLive, false);
  assert.equal(DOMAIN_LIVE, false);
});
