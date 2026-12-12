import type { ProofStatus } from "./xpost";

/*
 * Order of the claims on /handle/[handle] (rule QL-2): claims with a valid X proof first, then active claims without one
 * (listed under a red label: they are not linked to the account), then claims whose X post could not be read just now, then
 * retired claims. Inside each group, oldest claim first. Kept free of I/O so it is unit tested.
 */
export type ClaimGroup = "proven" | "unproven" | "unreachable" | "retired";

export const GROUP_ORDER: readonly ClaimGroup[] = ["proven", "unproven", "unreachable", "retired"];

export function claimGroup(row: { retiredAt: number }, status: ProofStatus | undefined): ClaimGroup {
  if (row.retiredAt) return "retired";
  if (status === "proven") return "proven";
  if (status === "unreachable" || status === undefined) return "unreachable";
  return "unproven";
}

export function groupClaims<R extends { id: number; retiredAt: number }>(rows: readonly R[], status: (r: R) => ProofStatus | undefined): Record<ClaimGroup, R[]> {
  const out: Record<ClaimGroup, R[]> = { proven: [], unproven: [], unreachable: [], retired: [] };
  for (const r of rows) out[claimGroup(r, status(r))].push(r);
  for (const g of GROUP_ORDER) out[g].sort((a, b) => a.id - b.id);
  return out;
}

/** The red label over active claims without a valid X proof. */
export const unprovenLabel = (handle: string, n: number) =>
  `${n === 1 ? "This address claims" : `These ${n} addresses claim`} @${handle} but ${n === 1 ? "has" : "have"} NO valid X proof: not linked to the account.`;
