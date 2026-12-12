import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { ETH_USD_FEED } from "@/config/chainfacts";
import { CONTRACTS, DEPLOYED, EVIDENCE_TXS, EXAMPLE, POWERS, TEAM_SIGNERS, registryLive } from "@/config/contracts";
import { allowPublic, tooMany } from "@/lib/guard";
import { rpcBatch } from "@/lib/feeds/rpc";
import { readCounts, readIndex } from "@/lib/server/registry";
import { getStore } from "@/lib/server/store";
import { ok } from "@/lib/server/respond";
import { NOT_A_GUARANTEE, WHERE } from "@/lib/qlock/copy";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/*
 * GET /api/proof: what anyone can check about this deployment in one request: chain id and head from the RPC, QlockRegistry's
 * address, code and counters read from the contract, event counts from its log history, where each check runs, every role's
 * powers, the token status and the build commit.
 */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "proof", 20, 600))) return tooMany();
  let chainId: number | null = null;
  let latest: number | null = null;
  let hasCode: boolean | null = null;
  try {
    const r = await rpcBatch<string>([{ method: "eth_chainId", params: [] }, { method: "eth_blockNumber", params: [] }, ...(registryLive() ? [{ method: "eth_getCode", params: [CONTRACTS.registry, "latest"] }] : [])]);
    chainId = typeof r[0] === "string" ? Number(BigInt(r[0])) : null;
    latest = typeof r[1] === "string" ? Number(BigInt(r[1])) : null;
    if (registryLive()) hasCode = typeof r[2] === "string" && r[2].length > 2;
  } catch {
    // reported as nulls
  }
  let registry: Record<string, unknown> = { address: null, status: "not deployed yet" };
  if (registryLive()) {
    const [counts, idx] = await Promise.all([readCounts().catch(() => null), readIndex().catch(() => null)]);
    const events: Record<string, number> = {};
    for (const e of idx?.events ?? []) events[e.kind] = (events[e.kind] ?? 0) + 1;
    const signers = new Set((idx?.events ?? []).filter((e) => e.kind === "Registered").map((e) => e.signer));
    const team = new Set(TEAM_SIGNERS.map((a) => a.toLowerCase()));
    const outside = [...signers].filter((a) => !team.has(a)).length;
    registry = { address: CONTRACTS.registry, signers: signers.size, teamSigners: TEAM_SIGNERS.length, outsideSigners: outside, deployBlock: CONTRACTS.deployBlock, deployTx: DEPLOYED.deployTx || null, hasCode, counts, events, eventsReadTo: idx?.head ?? null, unreadRanges: idx?.gaps ?? null };
  }
  return ok(
    {
      site: BRAND.url,
      chain: { expectedId: CHAIN.id, rpcChainId: chainId, latestBlock: latest, explorer: CHAIN.explorer },
      contracts: { qlockRegistry: registry, ethUsdFeed: ETH_USD_FEED },
      whereEachCheckRuns: WHERE,
      powers: POWERS,
      note: NOT_A_GUARANTEE,
      oneClickExample: EXAMPLE.handle ? EXAMPLE : "waiting for the first team proof (no team X post and announcement on chain yet)",
      evidenceTransactions: EVIDENCE_TXS.length,
      token: { symbol: BRAND.symbol, address: TOKEN.isLive ? BRAND.ca : null, status: TOKEN.isLive ? "launched" : "not launched" },
      source: hasGithub ? BRAND.github : null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.SOURCE_COMMIT || process.env.NEXT_PUBLIC_COMMIT || null,
    },
    30,
  );
}
