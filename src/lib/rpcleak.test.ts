import { test } from "node:test";
import assert from "node:assert/strict";
import { GENERIC_REFUSAL, REVERTED, RANGE_REFUSAL, redact, refusalCategory, revertData, upstreamError } from "./feeds/rpc-errors";

// A private endpoint whose URL carries its key: no part of it may reach a visitor.
const SECRET_URL = "https://robinhood-mainnet.g.alchemy.com/v2/SECRETKEY123";
process.env.ROBINHOOD_RPC_URL = SECRET_URL;

const leaks = (text: string) => /alchemy|SECRETKEY123|http/i.test(text);

class E extends Error {
  constructor(message: string, readonly revert = false, readonly data: string | null = null, readonly status = 0) {
    super(message);
  }
}

test("a revert keeps only the fixed text and validated hex data", () => {
  const e = upstreamError({ code: 3, message: `execution reverted at ${SECRET_URL}`, data: "0x08c379a0" }, E);
  assert.equal(e.message, REVERTED);
  assert.equal(e.revert, true);
  assert.equal(e.data, "0x08c379a0");
  const m = upstreamError({ code: -32000, message: `execution reverted (${SECRET_URL})` }, E);
  assert.equal(m.message, REVERTED);
  assert.equal(m.revert, true);
});

test("revert data must be whole-byte hex of at most 2,000 characters", () => {
  assert.equal(revertData(SECRET_URL), null);
  assert.equal(revertData("0x123"), null);
  assert.equal(revertData("0x" + "ab".repeat(1_000)), null);
  assert.equal(revertData("0x" + "ab".repeat(999))?.length, 2_000);
});

test("a refused transaction maps to a fixed category and stays final", () => {
  const cases: [string, string][] = [
    [`nonce too low: next nonce 5, tx nonce 4 (${SECRET_URL})`, "nonce too low"],
    [`insufficient funds for gas * price + value: ${SECRET_URL}`, "insufficient funds"],
    [`max fee per gas less than block base fee via ${SECRET_URL}`, "fee too low"],
    [`transaction underpriced ${SECRET_URL}`, "fee too low"],
    [`something odd at ${SECRET_URL}`, GENERIC_REFUSAL],
  ];
  for (const [message, want] of cases) {
    for (const method of ["eth_estimateGas", "eth_sendRawTransaction"]) {
      const e = upstreamError({ code: -32000, message }, E, method);
      assert.equal(e.message, want);
      assert.equal(e.revert, true, "final: no other endpoint is tried");
      assert.equal(e.data, null);
    }
  }
  assert.equal(refusalCategory(undefined), null);
});

test("any other refusal is the generic text and not final", () => {
  const e = upstreamError({ code: -32603, message: `upstream ${SECRET_URL} failed`, data: "0x1234" }, E, "eth_call");
  assert.equal(e.message, GENERIC_REFUSAL);
  assert.equal(e.revert, false);
  assert.equal(e.data, null);
});

test("redact masks URLs and key-like strings for the server log", () => {
  const r = redact(`failed at ${SECRET_URL} and robinhood-mainnet.g.alchemy.com/v2/abc key=AbCdEfGhIjKlMnOpQrStUvWxYz012345`);
  assert.ok(!leaks(r), r);
  assert.ok(!r.includes("AbCdEfGhIjKlMnOpQrStUvWxYz012345"));
});

test("the /api/rpc relay never forwards the upstream message (estimate, read, HTTP error)", async () => {
  const { POST } = await import("../app/api/rpc/route");
  const real = globalThis.fetch;
  const realWarn = console.warn;
  const logged: string[] = [];
  console.warn = (...a: unknown[]) => void logged.push(a.join(" "));
  let mode: "insufficient" | "other" | "http" | "range" = "insufficient";
  globalThis.fetch = (async () => {
    if (mode === "http") return new Response(JSON.stringify({ error: { code: -32000, message: `upstream ${SECRET_URL} down` } }), { status: 500 });
    const message = mode === "insufficient" ? `insufficient funds for gas * price + value at ${SECRET_URL}` : `backend ${SECRET_URL} refused`;
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32000, message } }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  const ask = async (body: unknown, ip: string) => {
    const res = await POST(new Request("http://127.0.0.1/api/rpc", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) }));
    return res.text();
  };
  try {
    const to = "0x000000000000000000000000000000000000dEaD";
    const est = await ask({ jsonrpc: "2.0", id: 1, method: "eth_estimateGas", params: [{ from: to, to, value: "0x1" }, "latest"] }, "10.0.0.1");
    assert.ok(!leaks(est), est);
    assert.match(est, /insufficient funds/);
    mode = "other";
    const rd = await ask({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: ["0x" + "11".repeat(32)] }, "10.0.0.2");
    assert.ok(!leaks(rd), rd);
    mode = "http";
    const h = await ask({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }, "10.0.0.3");
    assert.ok(!leaks(h), h);
    const batch = await ask([{ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }, { jsonrpc: "2.0", id: 2, method: "eth_chainId", params: [] }], "10.0.0.4");
    assert.ok(!leaks(batch), batch);
    for (const line of logged) assert.ok(!/SECRETKEY123|alchemy/i.test(line), line);
  } finally {
    globalThis.fetch = real;
    console.warn = realWarn;
  }
});

test("rpcCapped keeps range refusals final with a fixed text", async () => {
  const { rpcCapped, RpcError } = await import("./feeds/rpc");
  const real = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32005, message: `query returned more than 10000 results via ${SECRET_URL}` } }), { status: 200 })) as typeof fetch;
  try {
    await assert.rejects(rpcCapped("eth_getLogs", [{}], 10_000, () => new Error("too large")), (e: unknown) => e instanceof RpcError && e.revert && e.message === RANGE_REFUSAL);
  } finally {
    globalThis.fetch = real;
  }
});
