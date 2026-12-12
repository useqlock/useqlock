/*
 * Sentences that must read the same everywhere (check results, docs, /api/proof, llms.txt, README). Kept in one place so no
 * page can soften them.
 */

/** Under every check result (the order's risk: people reading "signed" as "safe"). */
export const NOT_A_GUARANTEE =
  "Signed means the registered key announced this address. It says nothing about the token's safety; a green result is not a safety guarantee. If the X account itself is taken over, the attacker can register a new key: look at the key's age and history.";

/** What QLOCK is not (the name says "lock"; the product holds nothing). */
export const LOCKS_NOTHING = "QLOCK is a signed contract-address registry. It locks nothing: no liquidity, no tokens, no funds.";

/** Where each part of a check runs. */
export const WHERE = {
  evm: "In the EVM (QlockRegistry on Robinhood Chain): who claimed the handle, which addresses each signer announced or revoked, when, and the hash of any SLH-DSA signature. Your browser reads this from the chain's RPC.",
  server: "On the QLOCK server: the X post each claim names is read from X's public embed and syndication endpoints (browsers cannot read X), with the account's current handle and numeric id. The post link is always shown so you can open it yourself.",
  browser: "In your browser: the optional SLH-DSA (FIPS 205) signature is taken from the announcement's transaction log and verified with the noble post-quantum library against the signer's key recorded on chain.",
} as const;

export const SLH_NOTE =
  "The SLH-DSA layer is optional. It is a second, hash-based signature (NIST FIPS 205, SLH-DSA-SHA2-128s) over the chain, the registry, the signer and the contract address. The contract stores only its hash and the public key; it does not verify it. It is an extra hash-based signature you can check in your browser; it does not make Robinhood Chain post-quantum.";
