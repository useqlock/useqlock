#!/usr/bin/env node
// Local end-to-end only. Prepares an anvil node (--chain-id 4663) for the browser run:
//   1. deploys QlockRegistry (scripts/deploy-anvil.mjs);
//   2. deploys two local tokens with the same symbol (contracts/test/mocks/E2EToken.sol): the "project" token and a look-alike;
//   3. anvil account 1 claims the handle "qlteam" (post id 0: no X post exists for a local chain) and announces the project
//      token, so the check page has a real record to read; account 3 claims the same handle and announces the look-alike
//      (the impostor case).
// Prints JSON with every address and hash. Refuses any RPC that is not on localhost.
//   node scripts/e2e-setup.mjs http://127.0.0.1:5012
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, encodeFunctionData, http, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const url = process.argv[2] ?? "http://127.0.0.1:5012";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error("local RPC only");
// anvil dev keys 0..3 (public, printed by anvil itself)
const KEYS = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
];
const chain = { id: 4663, name: "anvil-4663", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } };
const pub = createPublicClient({ chain, transport: http(url) });
const acc = KEYS.map((k) => privateKeyToAccount(k));
const wal = acc.map((account) => createWalletClient({ chain, transport: http(url), account }));
const abi = JSON.parse(readFileSync(new URL("../src/lib/contracts/registry-abi.json", import.meta.url)));
const tok = JSON.parse(readFileSync(fileURLToPath(new URL("../contracts/out/E2EToken.sol/E2EToken.json", import.meta.url)), "utf8"));

const deployed = JSON.parse(execFileSync("node", [fileURLToPath(new URL("./deploy-anvil.mjs", import.meta.url)), url], { encoding: "utf8" }).trim().split("\n").pop());
const gas = { ...deployed.gas };
const done = async (hash, label) => {
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${label} failed`);
  gas[label] = Number(r.gasUsed);
  return r;
};
const mk = async (i, name, symbol) => (await done(await wal[i].deployContract({ abi: tok.abi, bytecode: tok.bytecode.object, args: [name, symbol, parseEther("1000000")] }), `token ${name}`)).contractAddress;
const token = await mk(0, "Qlteam Token", "QLT");
const lookalike = await mk(3, "Qlteam Token", "QLT");
const tx = {};
const send = async (i, fn, args, label) => {
  const hash = await wal[i].sendTransaction({ to: deployed.registry, data: encodeFunctionData({ abi, functionName: fn, args }) });
  await done(hash, label);
  tx[label] = hash;
};
await send(1, "register", ["qlteam", 0n], "register qlteam (team)");
await send(1, "announce", [token, "0x" + "0".repeat(64), "0x"], "announce token (team)");
await send(3, "register", ["QLTeam", 0n], "register qlteam (impostor)");
await send(3, "announce", [lookalike, "0x" + "0".repeat(64), "0x"], "announce look-alike (impostor)");
console.log(JSON.stringify({ ...deployed, token, lookalike, team: acc[1].address, impostor: acc[3].address, browserWallet: acc[2].address, tx, gas }));
