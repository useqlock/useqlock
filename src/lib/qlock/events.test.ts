import { test } from "node:test";
import assert from "node:assert/strict";
import { toEventSelector } from "viem";
import { REGISTRY_ABI } from "../abi";
import { TOPICS } from "../../config/chainfacts";

test("every event topic the log scan filters on equals the topic of the ABI event", () => {
  for (const [name, topic] of Object.entries(TOPICS)) {
    const ev = REGISTRY_ABI.find((x) => x.type === "event" && x.name === name);
    assert.ok(ev, `event ${name} in the ABI`);
    assert.equal(toEventSelector(ev as never), topic, name);
  }
});
