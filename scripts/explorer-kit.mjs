#!/usr/bin/env node
// Writes the Blockscout verification kit for QlockRegistry to ../referensi/explorer/ (format: tools/explorer-verify in the
// owner's workspace): a standard JSON input with only src/QlockRegistry.sol and the exact compiler settings of foundry.toml,
// VERIFY.txt, and, once deployed, a check that the creation transaction carries exactly this bytecode (QlockRegistry has no
// constructor arguments, so its .args.txt is empty).
//   node scripts/explorer-kit.mjs                        (before deploy: JSON + VERIFY.txt with the address to fill)
//   node scripts/explorer-kit.mjs --registry 0x… --tx 0x… (after deploy: address + QlockRegistry.args.txt)
// With --solc <path> it also compiles the JSON and checks the creation code equals src/lib/contracts/bytecode.json.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { rpc } from "./rhrpc.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith("--") ? [...acc, [v.slice(2), all[i + 1]]] : acc), []));
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
// Default: the project's working folder next to this repository; --out <dir> writes anywhere else.
const out = args.out ? `${args.out.replace(/\/$/, "")}/` : here("../../referensi/explorer/");
mkdirSync(out, { recursive: true });
const input = {
  language: "Solidity",
  sources: { "src/QlockRegistry.sol": { content: readFileSync(here("../contracts/src/QlockRegistry.sol"), "utf8") } },
  settings: {
    optimizer: { enabled: true, runs: 500 },
    evmVersion: "cancun",
    metadata: { bytecodeHash: "none", appendCBOR: false },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
  },
};
writeFileSync(`${out}QlockRegistry.json`, JSON.stringify(input, null, 1));
const art = JSON.parse(readFileSync(here("../src/lib/contracts/bytecode.json"), "utf8")).QlockRegistry.toLowerCase();
if (args.solc) {
  const res = JSON.parse(execFileSync(args.solc, ["--standard-json"], { input: JSON.stringify(input), maxBuffer: 64 << 20 }).toString());
  const code = `0x${res.contracts["src/QlockRegistry.sol"].QlockRegistry.evm.bytecode.object}`.toLowerCase();
  console.log(code === art ? "PASS standard JSON compiles to the repository's creation code" : "FAIL creation code differs");
  if (code !== art) process.exit(1);
}
let address = "(fill in after deploy: node scripts/explorer-kit.mjs --registry 0x… --tx 0x…)";
let argsLine = "none (the constructor takes no arguments; QlockRegistry.args.txt is written empty after deploy)";
if (args.registry && args.tx) {
  const tx = await rpc("eth_getTransactionByHash", [args.tx]);
  const input0 = tx.input.toLowerCase();
  if (!input0.startsWith(art)) throw new Error("creation tx does not carry this repository's bytecode");
  const enc = input0.slice(art.length);
  if (enc.length) throw new Error("unexpected bytes after the creation code (QlockRegistry takes no constructor arguments)");
  writeFileSync(`${out}QlockRegistry.args.txt`, "");
  address = args.registry;
  argsLine = "none (QlockRegistry.args.txt is empty)";
}
writeFileSync(
  `${out}VERIFY.txt`,
  [
    "QlockRegistry verification kit (Robinhood Chain 4663) for Blockscout",
    "Compiler: v0.8.30+commit.73712a01",
    "Optimizer: enabled, 500 runs; EVM version cancun; metadata bytecodeHash none, no CBOR",
    "",
    "QlockRegistry",
    `  Address:              ${address}`,
    "  Contract (file:name): src/QlockRegistry.sol:QlockRegistry",
    "  Standard JSON input:  QlockRegistry.json",
    "  License:              MIT",
    `  Constructor args:     ${argsLine}`,
    "",
  ].join("\n"),
);
console.log(`kit written to ${out}`);
