"use client";

import { decodeEventLog, keccak256, type Hex } from "viem";
import { CHAIN } from "@/config/brand";
import { CONTRACTS } from "@/config/contracts";
import { TOPICS } from "@/config/chainfacts";
import { ERC20_ABI, REGISTRY_ABI } from "@/lib/abi";
import { read, readMany, rpcCall } from "@/lib/client";
import type { ClaimRow } from "./verdict";
import { hexToBytes, slhMessage } from "./message";
import { slhVerify } from "./slh";

/*
 * Reads the visitor's browser makes itself, through the site's read relay to the chain's RPC (the relay only forwards; the
 * answers are the node's). Nothing here asks the QLOCK server for an opinion.
 */

const R = () => CONTRACTS.registry as `0x${string}`;
const ZERO = `0x${"0".repeat(64)}`;

type RawReg = { signer: string; handleHash: string; registeredAt: bigint; proofPostId: bigint; retiredAt: bigint };
type RawAnn = { announcedAt: bigint; version: number; active: boolean; noteHash: string; slhSignatureHash: string; slhPublicKey: string };

export type TokenInfo = { address: string; hasCode: boolean; symbol: string | null; name: string | null };

export async function tokenInfo(address: string): Promise<TokenInfo> {
  const [code, meta] = await Promise.all([
    rpcCall<string>("eth_getCode", [address, "latest"]).catch(() => "0x"),
    readMany([
      { to: address, abi: ERC20_ABI, fn: "symbol" },
      { to: address, abi: ERC20_ABI, fn: "name" },
    ]).catch(() => [null, null]),
  ]);
  const clean = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, "").slice(0, 40) : null);
  return { address: address.toLowerCase(), hasCode: typeof code === "string" && code.length > 2, symbol: clean(meta[0]), name: clean(meta[1]) };
}

/** Every claim of a handle (up to 400) with the announcement of `token` by each claim's signer: one eth_call per 100. */
export async function claimsFor(handle: string, token: string): Promise<{ total: number; rows: ClaimRow[] }> {
  const rows: ClaimRow[] = [];
  let total = 0;
  for (let offset = 0; offset < 400; offset += 100) {
    const [, t, page] = await read<[string, bigint, { registrationId: bigint; registration: RawReg; announcement: RawAnn }[]]>({ to: R(), abi: REGISTRY_ABI, fn: "checkHandle", args: [handle, token, BigInt(offset), 100n] });
    total = Number(t);
    for (const p of page)
      rows.push({
        id: Number(p.registrationId),
        signer: p.registration.signer.toLowerCase(),
        registeredAt: Number(p.registration.registeredAt),
        retiredAt: Number(p.registration.retiredAt),
        proofPostId: p.registration.proofPostId.toString(),
        announcement: { active: p.announcement.active, version: Number(p.announcement.version), announcedAt: Number(p.announcement.announcedAt), slhSignatureHash: p.announcement.slhSignatureHash },
      });
    if (offset + 100 >= total) break;
  }
  return { total, rows };
}

export async function announcementOf(signer: string, token: string) {
  const a = await read<RawAnn>({ to: R(), abi: REGISTRY_ABI, fn: "announcement", args: [signer, token] });
  return { active: a.active, version: Number(a.version), announcedAt: Number(a.announcedAt), noteHash: a.noteHash, slhSignatureHash: a.slhSignatureHash, slhPublicKey: a.slhPublicKey };
}

/** Tokens a signer ever announced (first 100) with each one's current state. */
export async function signerAnnouncements(signer: string) {
  const tokens = await read<string[]>({ to: R(), abi: REGISTRY_ABI, fn: "signerTokens", args: [signer, 0n, 100n] });
  const states = (await readMany(tokens.map((t) => ({ to: R(), abi: REGISTRY_ABI, fn: "announcement", args: [signer, t] })))) as (RawAnn | null)[];
  return tokens.map((t, i) => ({ token: t.toLowerCase(), active: Boolean(states[i]?.active), version: Number(states[i]?.version ?? 0), announcedAt: Number(states[i]?.announcedAt ?? 0) }));
}

/** Signers that ever announced a token (first 100). */
export async function tokenSignerList(token: string): Promise<string[]> {
  return (await read<string[]>({ to: R(), abi: REGISTRY_ABI, fn: "tokenSigners", args: [token, 0n, 100n] })).map((s) => s.toLowerCase());
}

export type SlhCheck =
  | { state: "none" }
  | { state: "valid"; tx: string; publicKey: string; signatureBytes: number; ms: number }
  | { state: "invalid"; tx: string; reason: string }
  | { state: "unavailable"; reason: string };

/**
 * The SLH-DSA layer, checked here in the browser: find the Announced log (the server only says which transaction), read that
 * transaction's receipt from the RPC, decode the log, compare keccak256(signature) with the hash stored on chain, and verify
 * the signature over slhMessage(chain, registry, signer, token) with the key stored in the announcement.
 */
export async function checkSlh(signer: string, token: string): Promise<SlhCheck> {
  const a = await announcementOf(signer, token);
  if (a.slhSignatureHash === ZERO) return { state: "none" };
  const where = (await fetch(`/api/announcement?signer=${signer}&token=${token}&version=${a.version}`, { cache: "no-store" }).then((r) => r.json()).catch(() => null)) as { found?: boolean; tx?: string } | null;
  if (!where?.found || !where.tx) return { state: "unavailable", reason: "The announcement's transaction was not found in the event history yet." };
  const receipt = await rpcCall<{ logs: { address: string; topics: Hex[]; data: Hex }[] } | null>("eth_getTransactionReceipt", [where.tx]).catch(() => null);
  if (!receipt) return { state: "unavailable", reason: "The RPC did not return the transaction receipt." };
  const pad = (x: string) => `0x${x.toLowerCase().replace(/^0x/, "").padStart(64, "0")}`;
  const log = receipt.logs.find((l) => l.address.toLowerCase() === CONTRACTS.registry && l.topics[0] === TOPICS.Announced && l.topics[1]?.toLowerCase() === pad(signer) && l.topics[2]?.toLowerCase() === pad(token));
  if (!log) return { state: "invalid", tx: where.tx, reason: "That transaction holds no Announced log for this signer and address." };
  const ev = decodeEventLog({ abi: REGISTRY_ABI, data: log.data, topics: log.topics as [Hex, ...Hex[]] }) as unknown as { args: { slhSignature: Hex; slhSignatureHash: Hex } };
  const sig = ev.args.slhSignature;
  if (keccak256(sig) !== a.slhSignatureHash.toLowerCase()) return { state: "invalid", tx: where.tx, reason: "The signature in the log does not match the hash stored on chain (an older version of this announcement?)." };
  const t0 = performance.now();
  const msg = slhMessage({ chainId: CHAIN.id, registry: CONTRACTS.registry, signer, token });
  const ok = slhVerify(hexToBytes(sig), msg, hexToBytes(a.slhPublicKey));
  const ms = Math.round(performance.now() - t0);
  return ok ? { state: "valid", tx: where.tx, publicKey: a.slhPublicKey, signatureBytes: (sig.length - 2) / 2, ms } : { state: "invalid", tx: where.tx, reason: "The SLH-DSA signature does not verify against the signer's key." };
}

export type XProofAnswer = { status: import("./xpost").ProofStatus; postUrl: string | null; author: string | null; accountId: string | null; createdAt: number | null; edited: boolean; text: string | null; sources: string[]; mirror?: string | null; checkedAt: number; handle?: string };

/** The server-side X check of one claim (id), see /api/xproof. */
export async function xproof(id: number): Promise<XProofAnswer> {
  const r = await fetch(`/api/xproof?id=${id}`, { cache: "no-store" });
  const body = (await r.json().catch(() => null)) as (XProofAnswer & { error?: string }) | null;
  if (!r.ok || !body || body.error) return { status: "unreachable", postUrl: null, author: null, accountId: null, createdAt: null, edited: false, text: null, sources: [], checkedAt: Math.floor(Date.now() / 1000) };
  return body;
}
