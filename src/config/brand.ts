// Single place to change project identity. Everything on the site reads from here.
// To publish the real token contract address, replace the value of CA below. The header pill, the footer, the token page
// and every explorer link derive from it. Anything that is not a 0x + 40 hex address is treated as "not launched yet".

/** Contract address of $QLOCK on Robinhood Chain. "TBA" until the token exists: anything that is not 0x + 40 hex reads as not launched. */
const CA: string = "TBA";

/**
 * True once the domain serves this site. While false, pages carry noindex and a production host that is not the domain is served
 * as is instead of redirecting to a domain that does not serve the site.
 * 12 Dec 2026: useqlock.xyz was bought that day and does not resolve yet (NXDOMAIN), so false. The lead flips it once it serves.
 * 14 Dec 2026: useqlock.xyz serves this site (Cloudflare + Coolify, /api/health ok on chain 4663), so true.
 */
export const DOMAIN_LIVE = true;

export const isAddress = (v: string): v is `0x${string}` => /^0x[0-9a-fA-F]{40}$/.test(v);

const NAME = "QLOCK";
/** Short name for the nav and tight spaces. */
const SHORT = "QLOCK";
const SLUG = "qlock";
/** Shown upper case everywhere. The only place the ticker is written. */
const TICKER = "QLOCK";
const DOMAIN = "useqlock.xyz";
/** X account of the project (x.com/useqlock_xyz). Empty would hide X links, twitter:site and sameAs. */
const X_HANDLE: string = "useqlock_xyz";

export const BRAND = {
  name: NAME,
  short: SHORT,
  slug: SLUG,
  ticker: TICKER,
  symbol: `$${TICKER}`,
  domain: DOMAIN,
  url: `https://${DOMAIN}`,
  /** Token name as the owner wrote it ("qlock"), shown with the brand spelling. */
  tokenName: "QLOCK",
  /** Owner's slogan (order 12 Dec 2026), first sentence = slogan, rest = tagline. */
  slogan: "Fake accounts post fake contract addresses every day.",
  tagline: "QLOCK lets a project sign its real CA once, and lets anyone check a CA against that signature before buying.",
  category: "Signed contract address registry",
  chainName: "Robinhood Chain",
  description: `${NAME} is a public registry on Robinhood Chain where a project's signer, bound to its X account by a public post, announces the contract addresses (CAs) that are really its own. Paste a CA and an X handle to see whether that handle's proven signer announced it. It locks nothing and never rates a token.`,
  x: X_HANDLE ? `https://x.com/${X_HANDLE}` : "",
  hasX: X_HANDLE.length > 0,
  xHandle: X_HANDLE ? `@${X_HANDLE}` : "",
  /** Public source repository. None yet: empty hides the footer link, sameAs, llms.txt and /api/proof source. */
  github: "https://github.com/useqlock/useqlock" as string,
  ca: CA,
} as const;

/** True once BRAND.github points at an actual repository (owner/name), not empty or the bare host. */
export const hasGithub = /^https:\/\/github\.com\/[^/]+\/[^/]+/.test(BRAND.github);

// Public endpoints are the default. An operator can point the site at a private RPC with ROBINHOOD_RPC_URL
// (server) / NEXT_PUBLIC_ROBINHOOD_RPC_URL (browser). Both are optional.
const PUBLIC_RPC = "https://rpc.mainnet.chain.robinhood.com";

export const CHAIN = {
  id: 4663,
  hex: "0x1237",
  name: "Robinhood Chain",
  nativeSymbol: "ETH",
  decimals: 18,
  publicRpc: PUBLIC_RPC,
  rpc: process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL || PUBLIC_RPC,
  /** Second public endpoint, used for reads only when the first one fails. */
  fallbackRpc: "https://robinhood-rpc.publicnode.com",
  /** Third read endpoint for server code (some networks intercept the official host). */
  spareRpc: "https://robinhood.drpc.org",
  explorer: "https://robinhoodchain.blockscout.com",
} as const;

/** wallet_addEthereumChain parameters, used when the wallet does not know the chain yet (error 4902). */
export function addChainParams() {
  return {
    chainId: CHAIN.hex,
    chainName: CHAIN.name,
    rpcUrls: [CHAIN.publicRpc],
    blockExplorerUrls: [CHAIN.explorer],
    nativeCurrency: { name: "Ether", symbol: CHAIN.nativeSymbol, decimals: CHAIN.decimals },
  };
}

/** RPC for server code: the private endpoint when set, else the public one. */
export function serverRpc() {
  return process.env.ROBINHOOD_RPC_URL || process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL || PUBLIC_RPC;
}

export const TOKEN = {
  get isLive() {
    return isAddress(BRAND.ca);
  },
  get explorerUrl() {
    return isAddress(BRAND.ca) ? explorerToken(BRAND.ca) : null;
  },
};

export function explorerAddress(address: string) {
  return `${CHAIN.explorer}/address/${address}`;
}
export function explorerToken(address: string) {
  return `${CHAIN.explorer}/token/${address}`;
}
export function explorerTx(hash: string) {
  return `${CHAIN.explorer}/tx/${hash}`;
}
export function shortAddress(address: string, head = 6, tail = 4) {
  if (address.length <= head + tail + 2) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

/**
 * Chart links: DEXTools only. Robinhood Chain is listed there under the chain slug "robinhood".
 */
export const DEXTOOLS_CHAIN = "robinhood";
export function chartUrl(address: string): string | null {
  return isAddress(address) ? `https://www.dextools.io/app/en/${DEXTOOLS_CHAIN}/pair-explorer/${address.toLowerCase()}` : null;
}

/**
 * Where $QLOCK launches: TBA in public copy (statements say "launchpad TBA"). Internal note: Pons on Robinhood Chain is the
 * likely launchpad, as for the owner's other launches. Before the CA is real, the buy button opens the launchpad home and says "At launch".
 * QLOCK never needs the token: registering, announcing and checking are free (only gas for the writes).
 */
export const LAUNCHPAD = {
  name: "Pons",
  home: "https://ponsfamily.com/launchpad",
  tokenUrl: (address: string) => `https://ponsfamily.com/launchpad/${address.toLowerCase()}`,
} as const;

export function buyUrl(): string {
  return isAddress(BRAND.ca) ? LAUNCHPAD.tokenUrl(BRAND.ca) : LAUNCHPAD.home;
}
