#!/usr/bin/env node
// Checks a QlockRegistry deployment against this repository, using only the chain:
//   node scripts/verify-deployment.mjs --registry 0x… --tx 0x…
// 1. chain id is 4663; 2. the creation transaction carries exactly this repository's compiled QlockRegistry bytecode (no
// constructor arguments) and created that address; 3. the fixed rules read from the contract are the ones the site states
// (tag "QLOCK-CA-V1", SLH-DSA signature 7,856 bytes, handles up to 15 characters, pages up to 100); 4. normalize() and
// slhMessage() agree with the site's own code for a fixed input; 5. the contract holds no ETH; 6. the counters read back
// and src/config/contracts.ts DEPLOYED (when filled) names this address, block and transaction.
// RPC: VERIFY_RPC_URL if set (any URL), otherwise the official Robinhood Chain RPC resolved over DNS-over-HTTPS.
// Exit code 0 only when every check passes.
import { readFileSync } from "node:fs";
import { decodeFunctionResult, encodeFunctionData, encodePacked, getAddress, keccak256, toHex } from "viem";
import { rpc as rhRpc } from "./rhrpc.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith("--") ? [...acc, [v.slice(2), all[i + 1]]] : acc), []));
const URL_ = process.env.VERIFY_RPC_URL;
const rpc = URL_
  ? async (method, params = []) => {
      const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((x) => x.json());
      if (r.error) throw new Error(r.error.message);
      return r.result;
    }
  : rhRpc;
const art = JSON.parse(readFileSync(new URL("../src/lib/contracts/bytecode.json", import.meta.url)));
const abi = JSON.parse(readFileSync(new URL("../src/lib/contracts/registry-abi.json", import.meta.url)));
const cfg = readFileSync(new URL("../src/config/contracts.ts", import.meta.url), "utf8");

let failed = 0;
const check = (label, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
};
const registry = args.registry && getAddress(args.registry);
if (!registry || !args.tx) {
  console.log("usage: verify-deployment.mjs --registry 0x… --tx 0x…");
  process.exit(2);
}
const read = async (fn, a = []) => decodeFunctionResult({ abi, functionName: fn, data: await rpc("eth_call", [{ to: registry, data: encodeFunctionData({ abi, functionName: fn, args: a }) }, "latest"]) });

const chainId = Number(BigInt(await rpc("eth_chainId")));
check("chain id 4663 (Robinhood Chain)", chainId === 4663, `got ${chainId}`);
check("QlockRegistry has code", ((await rpc("eth_getCode", [registry, "latest"])) ?? "0x").length > 2);
const tx = await rpc("eth_getTransactionByHash", [args.tx]);
const rc = await rpc("eth_getTransactionReceipt", [args.tx]);
check("creation tx created this address", !!rc && rc.status === "0x1" && rc.contractAddress && getAddress(rc.contractAddress) === registry, rc?.contractAddress ?? "no receipt");
const code = art.QlockRegistry.toLowerCase();
check("creation input equals this repository's QlockRegistry exactly (no arguments)", (tx?.input ?? "").toLowerCase() === code, `${(code.length - 2) / 2} bytes compiled`);
check("SLH_TAG is \"QLOCK-CA-V1\" (bytes11)", (await read("SLH_TAG")) === toHex("QLOCK-CA-V1"));
check("SLH_SIGNATURE_BYTES 7856", (await read("SLH_SIGNATURE_BYTES")) === 7856n);
check("MAX_HANDLE_BYTES 15", (await read("MAX_HANDLE_BYTES")) === 15n);
check("MAX_PAGE 100", (await read("MAX_PAGE")) === 100n);
const [lower, hash] = await read("normalize", ["@QLock_Team".slice(1)]);
check("normalize lower-cases and hashes like the site", lower === "qlock_team" && hash === keccak256(toHex("qlock_team")), lower);
const signer = "0x000000000000000000000000000000000000a11c";
const token = "0x0000000000000000000000000000000000007070";
const msg = await read("slhMessage", [signer, token]);
const mine = encodePacked(["string", "uint256", "address", "address", "address"], ["QLOCK-CA-V1", 4663n, registry, signer, token]);
check("slhMessage equals the bytes the browser signs and verifies", msg.toLowerCase() === mine.toLowerCase(), `${(msg.length - 2) / 2} bytes`);
check("holds no ETH", BigInt(await rpc("eth_getBalance", [registry, "latest"])) === 0n);
const counts = await Promise.all(["registrationCount", "announcementCount", "revocationCount", "activeAnnouncementCount"].map((f) => read(f)));
check("counters read back", counts.every((c) => typeof c === "bigint"), counts.join(" / "));
const dep = /registry: "(0x[0-9a-fA-F]{40})"/.exec(cfg)?.[1];
if (dep) {
  check("src/config/contracts.ts DEPLOYED.registry is this address", getAddress(dep) === registry);
  const blk = Number(/deployBlock: ([\d_]+)/.exec(cfg)?.[1].replaceAll("_", "") ?? 0);
  check("DEPLOYED.deployBlock is the creation block", blk === Number(BigInt(rc.blockNumber)), `${blk}`);
  check("DEPLOYED.deployTx is this transaction", (/deployTx: "(0x[0-9a-fA-F]{64})"/.exec(cfg)?.[1] ?? "").toLowerCase() === args.tx.toLowerCase());
} else console.log("SKIP  DEPLOYED in src/config/contracts.ts is not filled yet");
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
