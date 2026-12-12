import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { CONTRACTS, EXAMPLE, POWERS, registryLive, registrySentence } from "@/config/contracts";
import { LOCKS_NOTHING, NOT_A_GUARANTEE, SLH_NOTE, WHERE } from "@/lib/qlock/copy";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.description} ${registrySentence()}`,
    "",
    "## What works",
    `- /check?ca=<address>&handle=<x handle>: whether that handle's proven signer announced the contract address on ${CHAIN.name} (chain id ${CHAIN.id}). No wallet needed.`,
    "- /announce: claim a handle, name the X proof post, set an optional SLH-DSA key, announce and revoke contract addresses, from the project's own wallet (dry run of every call without a wallet).",
    "- /signer/<address>, /handle/<handle>, /signers: every claim, key and announcement, read from the chain.",
    `- QlockRegistry: ${registryLive() ? CONTRACTS.registry : "not deployed yet"}.`,
    ...(EXAMPLE.handle ? [`- One-click example: @${EXAMPLE.handle}, signed ${EXAMPLE.token}, look-alike ${EXAMPLE.lookalike}.`] : []),
    "",
    "## Where each check runs",
    `- EVM: ${WHERE.evm}`,
    `- Server: ${WHERE.server}`,
    `- Browser: ${WHERE.browser}`,
    `- ${SLH_NOTE}`,
    "",
    "## Powers",
    ...POWERS.map((p) => `- ${p}`),
    "",
    "## Not claimed",
    `- ${LOCKS_NOTHING}`,
    `- ${NOT_A_GUARANTEE}`,
    "",
    "## Links",
    `- How it works: ${BRAND.url}/docs`,
    `- Evidence (team transactions, gas from receipts): ${BRAND.url}/evidence`,
    `- Proof (chain, contract, counters, commit): ${BRAND.url}/api/proof`,
    `- Health: ${BRAND.url}/api/health`,
    `- Token: ${BRAND.symbol}, ${TOKEN.isLive ? BRAND.ca : "not launched (CA TBA)"}. Token features are a Concept.`,
    ...(BRAND.hasX ? [`- X: ${BRAND.x}`] : []),
    ...(hasGithub ? [`- Source: ${BRAND.github}`] : []),
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
