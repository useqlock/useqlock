import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAND, DOMAIN_LIVE, TOKEN, buyUrl, hasGithub } from "../config/brand";

test("identity follows the order: public repository linked, CA live, domain live", () => {
  assert.equal(BRAND.name, "QLOCK");
  assert.equal(BRAND.symbol, "$QLOCK");
  assert.equal(BRAND.domain, "useqlock.xyz");
  assert.equal(BRAND.hasX, true);
  assert.equal(BRAND.x, "https://x.com/useqlock_xyz");
  assert.equal(hasGithub, true);
  assert.equal(BRAND.github, "https://github.com/useqlock/useqlock");
  assert.equal(BRAND.ca, "0x9ff1d2d1ab7987a9973cdf8590449ad5ea2b7f31");
  assert.equal(TOKEN.isLive, true);
  assert.equal(buyUrl(), "https://ponsfamily.com/launchpad/0x9ff1d2d1ab7987a9973cdf8590449ad5ea2b7f31");
  assert.equal(DOMAIN_LIVE, true);
});
