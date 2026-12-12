/*
 * Fixed Robinhood Chain (4663) facts the site uses. Addresses were read from the chain on 12 Dec 2026 (eth_getCode, symbol,
 * Chainlink description()); see referensi/REVIEW.txt.
 */

/** Chainlink ETH / USD standard proxy on Robinhood Chain, 8 decimals. Used only to price gas in USD on /evidence. */
export const ETH_USD_FEED = "0x78f3556b67e17df817d51ef5a990cdaf09e8d3a9" as const;

/** QlockRegistry event topics (keccak256 of the signatures; pinned against the ABI in src/lib/qlock/events.test.ts). */
export const TOPICS = {
  Registered: "0xc8fd5a911da3d22a8b964860f3db694f2e64351106a147adff3738a8aed7558b",
  ProofPostSet: "0x36cc702a8285b4354275d293f229269a440b8683d52ceb7378dbe8064e65c847",
  Retired: "0x2bf98c32b7c1c8a9bee7f74862173a5a16e2fce456dc49c3b2a44312f6d445f5",
  SlhKeySet: "0xf42e134f9475d2b47d029adf628b1a70cadb21b54686bc53d83ac8b9244b6c6d",
  Announced: "0x38438a59634cd6262bce1ca8617982f023bf876b3c96f74bf7e7f60c661dae18",
  Revoked: "0x1520a13b975941ad2c550e78a383d9a8a22f103113d4dbfd5aa7fcbe2fc01530",
} as const;

/** Largest block span the official RPC accepts for one getLogs with an address filter (measured 10 Dec 2026). */
export const LOG_SPAN = 10_000_000;
/** Most logs one getLogs may return on the official RPC. */
export const LOG_LIMIT = 10_000;
