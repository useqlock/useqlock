import type { ProofStatus } from "./xpost";

/*
 * The check's verdict from facts gathered in three places (claims and announcements from the EVM, X proof status from the
 * server). Pure, so the rules are unit tested. Only a claim that is ACTIVE (not retired) and PROVEN on X can make a contract
 * address "signed by @handle". Everything else is shown, but never counts.
 */

export type ClaimRow = {
  id: number;
  signer: string;
  registeredAt: number;
  retiredAt: number;
  proofPostId: string;
  /** This signer's announcement of the token being checked. version 0 = never announced. */
  announcement: { active: boolean; version: number; announcedAt: number; slhSignatureHash: string };
};

export type VerdictKind = "signed" | "revoked" | "not-signed" | "no-proven-signer" | "no-claims" | "unknown";

export type Verdict = {
  kind: VerdictKind;
  /** Proven, active claims whose signer has this CA active. */
  signedBy: ClaimRow[];
  /** Proven, active claims of the handle (the handle's "real" signers as far as X shows). */
  proven: ClaimRow[];
  /** Claims WITHOUT a valid X proof whose signer has this CA active: shown in red, never as "signed". */
  unprovenAnnounced: ClaimRow[];
  warnings: string[];
};

/** A proven key younger than this is flagged: new keys are normal at launch, and also what an account takeover adds. */
export const NEW_KEY_HOURS = 72;

export function hoursAgo(nowSec: number, then: number): string {
  const h = Math.max(0, Math.floor((nowSec - then) / 3600));
  return h < 1 ? "less than an hour ago" : h === 1 ? "1 hour ago" : h < 48 ? `${h} hours ago` : `${Math.floor(h / 24)} days ago`;
}

export function verdict(rows: ClaimRow[], proofs: Record<number, ProofStatus | undefined>, nowSec: number): Verdict {
  const proven = rows.filter((r) => r.retiredAt === 0 && proofs[r.id] === "proven");
  const signedBy = proven.filter((r) => r.announcement.active);
  const unprovenAnnounced = rows.filter((r) => r.retiredAt === 0 && proofs[r.id] !== "proven" && r.announcement.active);
  const warnings: string[] = [];
  if (unprovenAnnounced.length)
    warnings.push(
      `${unprovenAnnounced.length === 1 ? "An address" : `${unprovenAnnounced.length} addresses`} that ${unprovenAnnounced.length === 1 ? "claims" : "claim"} this handle but ${unprovenAnnounced.length === 1 ? "has" : "have"} NO valid X proof announced this contract. ${unprovenAnnounced.length === 1 ? "It is" : "They are"} not linked to the account: anyone can claim any handle.`,
    );
  if (proven.length > 1) warnings.push(`${proven.length} different signer keys are proven for this handle. Each was posted from the account; check the dates below, an account takeover can add a key.`);
  const newest = proven.reduce((m, r) => Math.max(m, r.registeredAt), 0);
  if (newest > 0 && nowSec - newest < NEW_KEY_HOURS * 3600) warnings.push(`A proven key of this handle was registered ${hoursAgo(nowSec, newest)}. New keys are normal at launch, and also what a taken-over account would add.`);
  const retiredSigned = rows.filter((r) => r.retiredAt !== 0 && proofs[r.id] === "proven" && r.announcement.active);
  if (retiredSigned.length) warnings.push("A retired key of this handle had announced this address. Retired keys do not count.");

  if (signedBy.length) return { kind: "signed", signedBy, proven, unprovenAnnounced, warnings };
  if (proven.some((r) => r.announcement.version > 0)) return { kind: "revoked", signedBy: [], proven, unprovenAnnounced, warnings };
  if (proven.length) return { kind: "not-signed", signedBy: [], proven, unprovenAnnounced, warnings };
  if (rows.some((r) => r.retiredAt === 0 && (proofs[r.id] === "unreachable" || proofs[r.id] === undefined))) return { kind: "unknown", signedBy: [], proven, unprovenAnnounced, warnings };
  if (rows.length === 0) return { kind: "no-claims", signedBy: [], proven, unprovenAnnounced, warnings };
  return { kind: "no-proven-signer", signedBy: [], proven, unprovenAnnounced, warnings };
}

/** Which claims get an X check first when a handle has many (spam cannot push the relevant ones out): at most `max`. */
export function proofOrder(rows: ClaimRow[], max = 40): ClaimRow[] {
  const score = (r: ClaimRow) => (r.retiredAt === 0 ? 4 : 0) + (r.announcement.active ? 2 : 0) + (r.proofPostId !== "0" ? 1 : 0);
  return [...rows].sort((a, b) => score(b) - score(a) || a.id - b.id).slice(0, max);
}

/** Symbols compared the way the site states it: trimmed, case-insensitive, after removing invisible characters. */
export function sameSymbol(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const n = (s: string) => s.replace(/[​-‏‪-‮⁠-⁩﻿]/g, "").trim().toLowerCase();
  return n(a).length > 0 && n(a) === n(b);
}

export const HEADLINE: Record<VerdictKind, (h: string) => string> = {
  signed: (h) => `Signed by @${h}`,
  revoked: (h) => `Revoked by @${h}`,
  "not-signed": (h) => `Not signed by @${h}`,
  "no-proven-signer": (h) => `No proven signer for @${h}`,
  "no-claims": (h) => `@${h} is not registered on QLOCK`,
  unknown: (h) => `Could not finish the X check for @${h}`,
};
