/*
 * How an upstream JSON-RPC error becomes an error the site may show. Kept apart from rpc.ts (no server-only import) so it is
 * unit tested. No text from the upstream message ever leaves this module: a node's message can carry its own URL, and a
 * private endpoint's URL carries its API key.
 *   - a revert (code 3, or a message that says it reverted) -> the fixed text "execution reverted" plus the revert data, only
 *     when it is whole-byte hex of at most 2,000 characters (the browser decodes the contract's custom errors from it);
 *   - a transaction the node refused (eth_estimateGas / eth_sendRawTransaction) -> one fixed category chosen by a pattern on
 *     the message (nonce too low, insufficient funds, fee too low...), or the generic refusal. It is final: no other endpoint
 *     is tried, as before;
 *   - anything else -> the generic refusal, not final (reads still try the next endpoint).
 * The server log may keep the node's words, but only after redact() has masked URLs and key-like strings.
 */

export const GENERIC_REFUSAL = "RPC refused the request";
export const REVERTED = "execution reverted";
export const RANGE_REFUSAL = "RPC refused the query range";
const HEX_DATA = /^0x([0-9a-fA-F]{2})*$/;
export const MAX_REVERT_DATA = 2_000;

/** Fixed texts for a refused transaction, matched on the upstream message; the first match wins. */
const REFUSALS: [RegExp, string][] = [
  [/nonce too low|nonce.*already been used|already known|known transaction/i, "nonce too low"],
  [/nonce too high|nonce gap/i, "nonce too high"],
  [/insufficient funds|insufficient balance|exceeds balance/i, "insufficient funds"],
  [/max fee per gas less than block base fee|fee too low|underpriced|fee cap|tip.*too low|gas price too low/i, "fee too low"],
  [/intrinsic gas too low|gas too low|out of gas/i, "gas limit too low"],
  [/exceeds block gas limit|gas limit.*too high|gas required exceeds/i, "gas limit too high"],
  [/invalid chain ?id|chain ?id mismatch/i, "wrong chain id"],
];

type Ctor<E> = new (message: string, revert?: boolean, data?: string | null, status?: number) => E;

/** Revert data the site may pass on: whole-byte hex within the size limit, otherwise nothing. */
export function revertData(data: unknown): string | null {
  return typeof data === "string" && data.length <= MAX_REVERT_DATA && HEX_DATA.test(data) ? data : null;
}

/** One of the fixed refusal categories, or null when the message matches none of them. */
export function refusalCategory(message: unknown): string | null {
  if (typeof message !== "string") return null;
  for (const [re, text] of REFUSALS) if (re.test(message)) return text;
  return null;
}

export const isRevert = (error: { message?: unknown; code?: unknown }) => error.code === 3 || (typeof error.message === "string" && /revert/i.test(error.message));

/**
 * The error a caller may show for an upstream JSON-RPC error. `revert` on the result means final (not retried elsewhere):
 * true for a revert and for any refusal of eth_estimateGas / eth_sendRawTransaction.
 */
export function upstreamError<E>(error: { message?: unknown; code?: unknown; data?: unknown }, Err: Ctor<E>, method = ""): E {
  if (isRevert(error)) return new Err(REVERTED, true, revertData(error.data));
  if (method === "eth_sendRawTransaction" || method === "eth_estimateGas") return new Err(refusalCategory(error.message) ?? GENERIC_REFUSAL, true, null);
  return new Err(GENERIC_REFUSAL, false, null);
}

/** Masks URLs, hosts with a path and long key-like tokens, for the server log only. */
export function redact(text: unknown, max = 300): string {
  // Cut first: the patterns below must never run over an unbounded upstream body.
  return String(text ?? "")
    .slice(0, 2_000)
    // A key split by the cut would be too short to match below: drop the partial run at the edge.
    .replace(/[A-Za-z0-9_-]+$/, "")
    .replace(/[a-z][a-z0-9+.-]{0,30}:\/\/\S+/gi, "[url]")
    .replace(/\b[\w-]+(\.[\w-]+)+\/\S*/g, "[url]")
    .replace(/[A-Za-z0-9_-]{24,}/g, "[key]")
    .slice(0, max);
}
