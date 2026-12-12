#!/usr/bin/env node
// Local chain only: deploys QlockRegistry (no constructor arguments) to an anvil node started with --chain-id 4663 and prints
// the address, deploy tx, block and gas as JSON. Uses anvil's well-known public dev key 0; refuses any RPC not on localhost.
//   node scripts/deploy-anvil.mjs http://127.0.0.1:5012
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync } from "node:fs";

const url = process.argv[2] ?? "http://127.0.0.1:5012";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error("local RPC only");
const KEY0 = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // anvil dev account 0 (public)
const chain = { id: 4663, name: "anvil-4663", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } };
const pub = createPublicClient({ chain, transport: http(url) });
const w = createWalletClient({ chain, transport: http(url), account: privateKeyToAccount(KEY0) });
const art = JSON.parse(readFileSync(new URL("../src/lib/contracts/bytecode.json", import.meta.url)));
const abi = JSON.parse(readFileSync(new URL("../src/lib/contracts/registry-abi.json", import.meta.url)));
const deployTx = await w.deployContract({ abi, bytecode: art.QlockRegistry, args: [] });
const r = await pub.waitForTransactionReceipt({ hash: deployTx });
if (r.status !== "success") throw new Error("deploy failed");
console.log(JSON.stringify({ registry: r.contractAddress, deployTx, deployBlock: Number(r.blockNumber), gas: { deploy: Number(r.gasUsed) } }));
