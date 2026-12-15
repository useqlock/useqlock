import { isAddress } from "@/config/brand";

/*
 * QlockRegistry on Robinhood Chain, deployed 15 Dec 2026: the address, deploy block and deploy transaction live here
 * (one place) and every page, /api/proof and llms.txt read them. Empty address = "not deployed yet" everywhere.
 *
 * The contract has no parameters: no fee, no bond, no owner, no pause, no upgrade. Fixed rules (constants in the source):
 *   handles 1-15 characters A-Z a-z 0-9 _ (lower-cased), SLH-DSA-SHA2-128s signatures exactly 7,856 bytes, list pages of at
 *   most 100 rows. Reasons in the internal notes ("Parameters").
 */
export const DEPLOYED = {
  registry: "0xf8dceb20115cddd418602a5b59593ccc4b13e8ca" as string,
  deployBlock: 138645591,
  deployTx: "0x6c305924fa339d54ed5b41b85cb49631b2ea6bbd9493b225149c4331d30b27ea" as string,
};

/** Local end-to-end runs (anvil, RPC on 127.0.0.1) may point the site at their own deployment. Ignored on any other RPC. */
const LOCAL_RPC = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL ?? "");
const localRegistry = LOCAL_RPC ? (process.env.NEXT_PUBLIC_QLOCK_LOCAL_REGISTRY ?? "") : "";

export const CONTRACTS = {
  registry: (isAddress(localRegistry) ? localRegistry : DEPLOYED.registry).toLowerCase() as `0x${string}` | "",
  deployBlock: isAddress(localRegistry) ? Number(process.env.NEXT_PUBLIC_QLOCK_LOCAL_BLOCK ?? 0) : DEPLOYED.deployBlock,
};

export const registryLive = () => isAddress(CONTRACTS.registry);

/** One sentence about the registry for meta descriptions and llms.txt; it follows the deploy state, never a fixed claim. */
export function registrySentence(): string {
  return registryLive()
    ? "Every registration, announcement and revoke is an event of the QlockRegistry contract on Robinhood Chain."
    : "The QlockRegistry contract is written and tested but not deployed yet, so no signer or announcement exists on chain.";
}

/**
 * The real example the one-click check loads once the team has made its first transactions (owner steps in
 * referensi/TEAM-TX-1212.txt). Empty until then: the button says exactly that instead of showing anything made up.
 *   handle      the team project's X handle (lower case, no @) whose signer announced `token`
 *   token       a CA that signer announced (with an SLH-DSA signature)
 *   lookalike   a contract on Robinhood Chain with the same symbol as `token` that the signer did NOT announce
 */
export const EXAMPLE = {
  handle: "" as string,
  token: "" as string,
  lookalike: "" as string,
};

export const exampleReady = () => registryLive() && EXAMPLE.handle.length > 0 && isAddress(EXAMPLE.token);
export const lookalikeReady = () => exampleReady() && isAddress(EXAMPLE.lookalike);

/**
 * Team transactions shown on /evidence once they exist: hash + what it proves. Gas is read from each receipt at request time,
 * never typed here.
 */
export const EVIDENCE_TXS: { hash: string; what: string }[] = [];

/**
 * Signer wallets that belong to the QLOCK team or its other projects, listed openly so /evidence and /api/proof can count
 * signers from outside the team honestly ("outside signers so far: N"). Team wallets are never presented as anything else.
 */
export const TEAM_SIGNERS: string[] = [];

/** What each role can do, stated exactly as QlockRegistry enforces it. Used on /docs, /api/proof and llms.txt. */
export const POWERS: string[] = [
  "Anyone can claim any X handle with register(). A claim reserves nothing: several signers can claim the same handle, and all of them are listed. A claim counts as proven only when the X post it names is, at the time of the check, by that handle and contains the proof line for this chain, registry and signer. That check runs on the QLOCK server, not in the contract.",
  "A signer can announce a contract address (one transaction), revoke it, and announce it again later (a new version). A signer can name or change its proof post, retire a claim, and set or change its SLH-DSA public key. Earlier announcements keep the key they were signed under.",
  "Nobody else can change a signer's records. The contract has no owner, no admin, no pause, no upgrade and no fee, and it holds no funds or tokens.",
  "The QLOCK team runs this website and its server-side X check. The team has no power over the contract; anyone can read the same events and open the same X posts.",
];
