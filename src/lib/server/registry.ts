import "server-only";
import { decodeEventLog, decodeFunctionResult, encodeFunctionData } from "viem";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { TOPICS } from "@/config/chainfacts";
import { ERC20_ABI, REGISTRY_ABI } from "@/lib/abi";
import { RpcError, rpc, rpcBatch, rpcCapped } from "@/lib/feeds/rpc";
import { scanBack, type Reader } from "@/lib/logscan";
import { cacheGet, cacheSet } from "@/lib/server/cache";

/*
 * Server reads of QlockRegistry: contract state by eth_call and the full event history by eth_getLogs on the official RPC
 * (one address filter, windows of at most 10,000,000 blocks). The event index is rebuilt from the chain and cached for 15 s;
 * nothing is stored that the chain does not hold.
 */

export type Registration = { id: number; signer: string; handleHash: string; registeredAt: number; proofPostId: bigint; retiredAt: number };
export type Announcement = { announcedAt: number; version: number; active: boolean; noteHash: string; slhSignatureHash: string; slhPublicKey: string };

const ZERO32 = `0x${"0".repeat(64)}`;

async function call<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
  const data = encodeFunctionData({ abi: REGISTRY_ABI, functionName: fn, args } as never);
  const raw = await rpc<`0x${string}`>("eth_call", [{ to: CONTRACTS.registry, data }, "latest"]);
  return decodeFunctionResult({ abi: REGISTRY_ABI, functionName: fn, data: raw } as never) as T;
}

type RawReg = { signer: string; handleHash: string; registeredAt: bigint; proofPostId: bigint; retiredAt: bigint };
type RawAnn = { announcedAt: bigint; version: number; active: boolean; noteHash: string; slhSignatureHash: string; slhPublicKey: string };

const reg = (id: bigint | number, r: RawReg): Registration => ({
  id: Number(id),
  signer: r.signer.toLowerCase(),
  handleHash: r.handleHash,
  registeredAt: Number(r.registeredAt),
  proofPostId: r.proofPostId,
  retiredAt: Number(r.retiredAt),
});
const ann = (a: RawAnn): Announcement => ({
  announcedAt: Number(a.announcedAt),
 
  version: Number(a.version),
  active: a.active,
  noteHash: a.noteHash,
  slhSignatureHash: a.slhSignatureHash,
  slhPublicKey: a.slhPublicKey,
});
export const hasSlh = (a: Announcement) => a.slhSignatureHash !== ZERO32;

export async function readRegistration(id: number): Promise<Registration | null> {
  try {
    return reg(id, await call<RawReg>("registration", [BigInt(id)]));
  } catch (e) {
    if (e instanceof RpcError && e.revert) return null;
    throw e;
  }
}

export async function readAnnouncement(signer: string, token: string): Promise<Announcement> {
  return ann(await call<RawAnn>("announcement", [signer, token]));
}

export async function readCounts() {
  const names = ["registrationCount", "announcementCount", "revocationCount", "activeAnnouncementCount"] as const;
  const raw = await rpcBatch<string>(names.map((fn) => ({ method: "eth_call", params: [{ to: CONTRACTS.registry, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: fn }) }, "latest"] })));
  const out: Record<(typeof names)[number], number | null> = { registrationCount: null, announcementCount: null, revocationCount: null, activeAnnouncementCount: null };
  names.forEach((n, i) => {
    out[n] = typeof raw[i] === "string" && raw[i]!.length > 2 ? Number(BigInt(raw[i]!)) : null;
  });
  return out;
}

export async function readSlhKey(signer: string): Promise<{ key: string; setAt: number }> {
  const [key, setAt] = await Promise.all([call<string>("slhPublicKeyOf", [signer]), call<bigint>("slhKeySetAt", [signer])]);
  return { key, setAt: Number(setAt) };
}

/** Every registration of a handle (pages of 100), oldest first. */
export async function readHandle(handle: string): Promise<{ handleHash: string; rows: Registration[] }> {
  const rows: Registration[] = [];
  let handleHash = ZERO32;
  for (let offset = 0; offset < 2_000; offset += 100) {
    const [h, total, page] = await call<[string, bigint, { registrationId: bigint; registration: RawReg }[]]>("checkHandle", [handle, "0x0000000000000000000000000000000000000001", BigInt(offset), 100n]);
    handleHash = h;
    for (const r of page) rows.push(reg(r.registrationId, r.registration));
    if (BigInt(offset + 100) >= total) break;
  }
  return { handleHash, rows };
}

/** Everything one signer has: claims (with handles from the index), SLH key, every token it announced with its state. */
export async function readSigner(signer: string) {
  const [rows, ids] = await call<[RawReg[], bigint[]]>("signerRegistrations", [signer, 0n, 100n]);
  const registrations = rows.map((r, i) => reg(ids[i], r));
  const tokens = (await call<string[]>("signerTokens", [signer, 0n, 100n])).map((t) => t.toLowerCase());
  const anns = await Promise.all(tokens.map((t) => readAnnouncement(signer, t)));
  const slh = await readSlhKey(signer);
  return { registrations, tokens: tokens.map((t, i) => ({ token: t, ...anns[i] })), slh };
}

/** Signers who ever announced a token, with each one's current state for it. */
export async function readTokenSigners(token: string) {
  const signers = (await call<string[]>("tokenSigners", [token, 0n, 100n])).map((s) => s.toLowerCase());
  const anns = await Promise.all(signers.map((s) => readAnnouncement(s, token)));
  return signers.map((s, i) => ({ signer: s, ...anns[i] }));
}

/** symbol / name / decimals / code size of any address, through plain reads; nulls when absent. */
export async function readTokenMeta(token: string) {
  const sel = ["symbol", "name", "decimals"] as const;
  const [code, ...raw] = await rpcBatch<string>([
    { method: "eth_getCode", params: [token, "latest"] },
    ...sel.map((fn) => ({ method: "eth_call", params: [{ to: token, data: encodeFunctionData({ abi: ERC20_ABI, functionName: fn }), gas: "0x30d40" }, "latest"] })),
  ]);
  const dec = <T,>(fn: (typeof sel)[number], v: string | null): T | null => {
    if (typeof v !== "string" || v.length <= 2) return null;
    try {
      return decodeFunctionResult({ abi: ERC20_ABI, functionName: fn, data: v as `0x${string}` }) as T;
    } catch {
      // bytes32 symbols (old tokens): decode as a short string
      if (fn !== "decimals" && v.length === 66) return Buffer.from(v.slice(2), "hex").toString("utf8").replace(/\0+$/, "") as T;
      return null;
    }
  };
  const symbol = dec<string>("symbol", raw[0]);
  const name = dec<string>("name", raw[1]);
  const decimals = dec<number>("decimals", raw[2]);
  return { codeBytes: typeof code === "string" ? (code.length - 2) / 2 : null, symbol: symbol ? clean(symbol) : null, name: name ? clean(name) : null, decimals: decimals === null ? null : Number(decimals) };
}

/** Token names are data from any contract: strip control characters and cap the length before display. */
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, "").slice(0, 40);

// ------------------------------------------------------------------ event index

export type IndexEvent =
  | { kind: "Registered"; block: number; tx: string; logIndex: number; id: number; signer: string; handleHash: string; handle: string; proofPostId: string }
  | { kind: "ProofPostSet"; block: number; tx: string; logIndex: number; id: number; signer: string; proofPostId: string }
  | { kind: "Retired"; block: number; tx: string; logIndex: number; id: number; signer: string }
  | { kind: "SlhKeySet"; block: number; tx: string; logIndex: number; signer: string; publicKey: string }
  | { kind: "Announced"; block: number; tx: string; logIndex: number; signer: string; token: string; version: number; slh: boolean }
  | { kind: "Revoked"; block: number; tx: string; logIndex: number; signer: string; token: string; version: number };

export type RegistryIndex = { head: number; fromBlock: number; events: IndexEvent[]; gaps: [number, number][]; handles: Record<string, string>; readAt: number };

type RawLog = { topics: `0x${string}`[]; data: `0x${string}`; blockNumber: string; transactionHash: string; logIndex: string };

function decode(l: RawLog): IndexEvent | null {
  try {
    const d = decodeEventLog({ abi: REGISTRY_ABI, data: l.data, topics: l.topics as [`0x${string}`, ...`0x${string}`[]] }) as unknown as { eventName: string; args: Record<string, unknown> };
    const base = { block: Number(BigInt(l.blockNumber)), tx: l.transactionHash, logIndex: Number(BigInt(l.logIndex)) };
    const a = d.args;
    const s = (k: string) => String(a[k]).toLowerCase();
    switch (d.eventName) {
      case "Registered":
        return { kind: "Registered", ...base, id: Number(a.id), signer: s("signer"), handleHash: s("handleHash"), handle: String(a.handle), proofPostId: String(a.proofPostId) };
      case "ProofPostSet":
        return { kind: "ProofPostSet", ...base, id: Number(a.id), signer: s("signer"), proofPostId: String(a.proofPostId) };
      case "Retired":
        return { kind: "Retired", ...base, id: Number(a.id), signer: s("signer") };
      case "SlhKeySet":
        return { kind: "SlhKeySet", ...base, signer: s("signer"), publicKey: s("publicKey") };
      case "Announced":
        return { kind: "Announced", ...base, signer: s("signer"), token: s("token"), version: Number(a.version), slh: String(a.slhSignatureHash) !== ZERO32 };
      case "Revoked":
        return { kind: "Revoked", ...base, signer: s("signer"), token: s("token"), version: Number(a.version) };
    }
  } catch {
    // not one of ours
  }
  return null;
}

let inflight: Promise<RegistryIndex> | null = null;

const IDX_KEY = () => `idx:v2:${CONTRACTS.registry}`;
/** Re-read overlap at the head (blocks), so a log first seen in a block that was then replaced is read again. */
const OVERLAP = 64;

/**
 * The whole event history of QlockRegistry, newest first, with any unread block range named as a gap. Kept in the store and
 * extended from its last head (never rescanned from the deploy block once read) when older than 15 s, or at once when `fresh`
 * is asked for (right after a visitor's own transaction; only the blocks since the last read are fetched, single-flight).
 */
export async function readIndex(opts: { fresh?: boolean } = {}): Promise<RegistryIndex | null> {
  if (!registryLive()) return null;
  const hit = await cacheGet(IDX_KEY());
  const prev = hit ? (JSON.parse(hit) as RegistryIndex) : null;
  const age = prev ? Date.now() / 1000 - prev.readAt : Infinity;
  if (prev && age < (opts.fresh ? 0.5 : 15)) return prev;
  inflight ??= (async () => {
    const head = Number(BigInt(await rpc<string>("eth_blockNumber", [])));
    const from = Math.max(0, CONTRACTS.deployBlock);
    const start = prev && prev.gaps.length === 0 ? Math.max(from, prev.head - OVERLAP) : from;
    const read: Reader<RawLog> = async (lo, hi) => {
      try {
        const logs = await rpcCapped<RawLog[]>(
          "eth_getLogs",
          [{ address: CONTRACTS.registry, fromBlock: `0x${lo.toString(16)}`, toBlock: `0x${hi.toString(16)}`, topics: [Object.values(TOPICS)] }],
          8_000_000,
          () => new RpcError("too large", true),
        );
        return { ok: true, logs };
      } catch (e) {
        if (e instanceof RpcError && e.revert) return { ok: false, error: { kind: "too-large" } };
        return { ok: false, error: { kind: "failed", message: e instanceof Error ? e.message : String(e) } };
      }
    };
    const r = await scanBack(read, start, head, { maxCalls: 40, retryDelayMs: 800 });
    const fresh = r.logs.map(decode).filter((e): e is IndexEvent => e !== null);
    const kept = start === from || !prev ? [] : prev.events.filter((e) => e.block < start);
    const seen = new Set<string>();
    const events = [...fresh, ...kept].filter((e) => {
      const k = `${e.tx}:${e.logIndex}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    events.sort((a, b) => b.block - a.block || b.logIndex - a.logIndex);
    const handles: Record<string, string> = {};
    for (const e of events) if (e.kind === "Registered") handles[e.handleHash] = e.handle;
    const out: RegistryIndex = { head, fromBlock: from, events, gaps: r.gaps, handles, readAt: Math.floor(Date.now() / 1000) };
    await cacheSet(IDX_KEY(), JSON.stringify(out), r.gaps.length ? 30 : 86_400);
    return out;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

/** The newest Announced log of signer + token (to fetch its SLH-DSA signature from the transaction receipt). */
export function lastAnnounce(idx: RegistryIndex, signer: string, token: string) {
  const s = signer.toLowerCase();
  const t = token.toLowerCase();
  return idx.events.find((e) => e.kind === "Announced" && e.signer === s && e.token === t) as Extract<IndexEvent, { kind: "Announced" }> | undefined;
}
