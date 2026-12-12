"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CHAIN, explorerAddress, explorerTx, isAddress, shortAddress } from "@/config/brand";
import { CONTRACTS, EXAMPLE, exampleReady, lookalikeReady, registryLive } from "@/config/contracts";
import { CheckIcon, CloseIcon, ExternalIcon } from "@/components/site/Icons";
import { NOT_A_GUARANTEE, WHERE } from "@/lib/qlock/copy";
import { normalizeHandle } from "@/lib/qlock/message";
import { STATUS_WORDS, mirrorNote, type ProofStatus } from "@/lib/qlock/xpost";
import { HEADLINE, hoursAgo, proofOrder, sameSymbol, verdict, type ClaimRow, type Verdict } from "@/lib/qlock/verdict";
import { checkSlh, claimsFor, signerAnnouncements, tokenInfo, tokenSignerList, xproof, type SlhCheck, type TokenInfo, type XProofAnswer } from "@/lib/qlock/browser";
import { explain } from "@/lib/client";
import { age, utc } from "@/lib/format";

type StepState = "idle" | "run" | "ok" | "bad" | "skip";
type Result = {
  handle: string;
  token: TokenInfo;
  rows: ClaimRow[];
  total: number;
  proofs: Record<number, XProofAnswer>;
  v: Verdict;
  slh: SlhCheck | null;
  provenTokens: { signer: string; token: string; symbol: string | null; active: boolean }[];
  otherSigners: string[];
  at: number;
};

const now = () => Math.floor(Date.now() / 1000);

function StepIcon({ s }: { s: StepState }) {
  if (s === "run") return <span className="ql-spin mt-0.5" aria-label="running" />;
  if (s === "ok") return <span className="ql-pop mt-0.5 grid h-5 w-5 place-items-center rounded-full bg-lime text-black"><CheckIcon size={12} /></span>;
  if (s === "bad") return <span className="ql-pop mt-0.5 grid h-5 w-5 place-items-center rounded-full bg-risk text-black"><CloseIcon size={12} /></span>;
  return <span className="mt-1.5 block h-3 w-3 rounded-full border border-line2" />;
}

function proofChip(s: ProofStatus | undefined) {
  if (!s) return <span className="ql-chip">checking X…</span>;
  if (s === "proven") return <span className="ql-chip good">X proof valid</span>;
  if (s === "unreachable") return <span className="ql-chip warn">X not reachable</span>;
  return <span className="ql-chip bad">no valid X proof</span>;
}

export function CheckRunner({ initialCa = "", initialHandle = "" }: { initialCa?: string; initialHandle?: string }) {
  const [ca, setCa] = useState(initialCa);
  const [handle, setHandle] = useState(initialHandle);
  const [steps, setSteps] = useState<{ evm: StepState; server: StepState; browser: StepState }>({ evm: "idle", server: "idle", browser: "idle" });
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  const run = useCallback(async (caIn: string, handleIn: string) => {
    setErr(null);
    setRes(null);
    const h = normalizeHandle(handleIn);
    const t = caIn.trim();
    if (!isAddress(t)) return setErr("Paste a contract address: 0x followed by 40 hexadecimal characters.");
    if (!h) return setErr("Type the X handle the CA should belong to: 1 to 15 letters, digits or underscores (the @ is optional).");
    if (!registryLive()) return setErr("QlockRegistry is not deployed yet, so no project has signed anything. Nothing can be checked until it is.");
    setBusy(true);
    setSteps({ evm: "run", server: "idle", browser: "idle" });
    try {
      // 1. EVM: claims of the handle + each signer's announcement of this address; who else announced it; token metadata.
      const [token, claims, others] = await Promise.all([tokenInfo(t), claimsFor(h, t), tokenSignerList(t)]);
      setSteps((s) => ({ ...s, evm: "ok", server: "run" }));
      // 2. Server: X proof of each claim (the relevant ones first, at most 40).
      const proofs: Record<number, XProofAnswer> = {};
      const order = proofOrder(claims.rows);
      for (let i = 0; i < order.length; i += 6) {
        const part = order.slice(i, i + 6);
        const got = await Promise.all(part.map((r) => xproof(r.id)));
        part.forEach((r, k) => (proofs[r.id] = got[k]));
      }
      const status: Record<number, ProofStatus | undefined> = Object.fromEntries(Object.entries(proofs).map(([k, v]) => [Number(k), v.status]));
      const v = verdict(claims.rows, status, now());
      setSteps((s) => ({ ...s, server: v.proven.length ? "ok" : claims.rows.length ? "bad" : "skip", browser: v.kind === "signed" ? "run" : "skip" }));
      // 3. Browser: SLH-DSA of the signed announcement, if any.
      let slh: SlhCheck | null = null;
      if (v.kind === "signed") {
        slh = await checkSlh(v.signedBy[0].signer, t).catch((e) => ({ state: "unavailable", reason: explain(e) }) as SlhCheck);
        setSteps((s) => ({ ...s, browser: slh?.state === "valid" ? "ok" : slh?.state === "invalid" ? "bad" : "skip" }));
      }
      // What @handle's proven signers did announce (for "not signed": the real CA next to the pasted one).
      const provenTokens: Result["provenTokens"] = [];
      for (const p of v.proven.slice(0, 3)) {
        const list = await signerAnnouncements(p.signer).catch(() => []);
        const metas = await Promise.all(list.slice(0, 12).map((x) => tokenInfo(x.token).catch(() => null)));
        list.slice(0, 12).forEach((x, i) => provenTokens.push({ signer: p.signer, token: x.token, symbol: metas[i]?.symbol ?? null, active: x.active }));
      }
      const signersOfHandle = new Set(claims.rows.map((r) => r.signer));
      setRes({ handle: h, token, rows: claims.rows, total: claims.total, proofs, v, slh, provenTokens, otherSigners: others.filter((s) => !signersOfHandle.has(s)), at: now() });
    } catch (e) {
      setErr(explain(e));
      setSteps({ evm: "bad", server: "idle", browser: "idle" });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!initialCa || !initialHandle) return;
    const t = setTimeout(() => void run(initialCa, initialHandle), 0);
    return () => clearTimeout(t);
  }, [initialCa, initialHandle, run]);

  const go = (c: string, h: string) => {
    setCa(c);
    setHandle(h);
    const u = new URL(window.location.href);
    u.searchParams.set("ca", c);
    u.searchParams.set("handle", h.replace(/^@/, ""));
    window.history.replaceState(null, "", u.toString());
    void run(c, h);
  };

  return (
    <div className="grid gap-6">
      <form
        className="ql-panel grid gap-4 p-5 md:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          go(ca, handle);
        }}
      >
        <div className="grid gap-4 md:grid-cols-[1.6fr_1fr_auto] md:items-end">
          <label className="grid gap-1.5">
            <span className="ql-label">Contract address (CA)</span>
            <input className="ql-field ql-mono" value={ca} onChange={(e) => setCa(e.target.value)} placeholder="0x…" spellCheck={false} autoComplete="off" data-testid="check-ca" />
          </label>
          <label className="grid gap-1.5">
            <span className="ql-label">Project&apos;s X handle</span>
            <input className="ql-field" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@project" spellCheck={false} autoComplete="off" data-testid="check-handle" />
          </label>
          <button type="submit" className="ql-btn" disabled={busy} data-testid="check-run">
            {busy ? "Checking…" : "Check"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button type="button" className="ql-btn ql-btn-outline ql-btn-sm" disabled={busy || !exampleReady()} onClick={() => go(EXAMPLE.token, EXAMPLE.handle)} data-testid="example-real">
            Check a real CA
          </button>
          <button type="button" className="ql-btn ql-btn-ghost ql-btn-sm" disabled={busy || !lookalikeReady()} onClick={() => go(EXAMPLE.lookalike, EXAMPLE.handle)} data-testid="example-lookalike">
            Then its look-alike
          </button>
          <span className="ql-small" data-testid="example-state">
            {exampleReady()
              ? `Loads @${EXAMPLE.handle}'s real announcement from the chain, ${lookalikeReady() ? "then a contract with the same symbol that it did not sign" : "(no same-symbol look-alike found on chain yet)"}. No wallet needed.`
              : registryLive()
                ? "Waiting for the first team proof: these buttons switch on once a team project's X post and announcement are on chain. Nothing is shown before it is real."
                : "Waiting for the first team proof: QlockRegistry is not deployed yet, so no announcement exists and there is nothing real to load."}{" "}
            <a className="ql-link" href="/api/proof" target="_blank" rel="noreferrer">
              /api/proof
            </a>
          </span>
        </div>
      </form>

      {err ? (
        <p className="ql-alert" role="alert" data-testid="check-error">
          {err}
        </p>
      ) : null}

      {steps.evm !== "idle" ? (
        <div className="ql-panel ql-drop p-5 md:p-6" data-testid="check-result">
          {res ? <VerdictHead res={res} /> : <p className="ql-h3">Checking…</p>}
          <div className="mt-5">
            <div className="ql-step">
              <StepIcon s={steps.evm} />
              <div>
                <p className="font-semibold">1. Read from the EVM (your browser → {CHAIN.name} RPC)</p>
                <p className="ql-small">{WHERE.evm}</p>
                {res ? (
                  <p className="ql-small mt-1" data-testid="step-evm">
                    {res.total} claim{res.total === 1 ? "" : "s"} for @{res.handle}; {res.rows.filter((r) => r.announcement.active).length} of their signers have this address announced now.
                    {res.token.hasCode ? "" : " The pasted address has no contract code."}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="ql-step">
              <StepIcon s={steps.server} />
              <div>
                <p className="font-semibold">2. X proof of each claim (QLOCK server)</p>
                <p className="ql-small">{WHERE.server}</p>
                {res && res.rows.length ? <ClaimTable res={res} /> : null}
              </div>
            </div>
            <div className="ql-step">
              <StepIcon s={steps.browser} />
              <div>
                <p className="font-semibold">3. Optional SLH-DSA signature (your browser)</p>
                <p className="ql-small">{WHERE.browser}</p>
                {res ? <SlhLine slh={res.slh} signed={res.v.kind === "signed"} /> : null}
              </div>
            </div>
          </div>
          {res && res.v.kind !== "signed" && res.provenTokens.length ? <ProvenTokens res={res} /> : null}
          {res && res.otherSigners.length ? (
            <p className="ql-small mt-4" data-testid="other-signers">
              Also announced by {res.otherSigners.length} signer{res.otherSigners.length === 1 ? "" : "s"} with no claim on @{res.handle}:{" "}
              {res.otherSigners.slice(0, 5).map((s, i) => (
                <span key={s}>
                  {i ? ", " : ""}
                  <Link className="ql-link ql-mono" href={`/signer/${s}`}>
                    {shortAddress(s)}
                  </Link>
                </span>
              ))}
              . Anyone can announce any address; only a proven claim on the handle counts.
            </p>
          ) : null}
          <p className="ql-note mt-5" data-testid="not-a-guarantee">
            {NOT_A_GUARANTEE}
          </p>
          {res ? (
            <p className="ql-small mt-3">
              Read at {utc(res.at)}. Registry{" "}
              <a className="ql-link ql-mono" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">
                {shortAddress(CONTRACTS.registry)}
              </a>
              . <Link className="ql-link" href={`/handle/${res.handle}`}>All claims of @{res.handle}</Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function VerdictHead({ res }: { res: Result }) {
  const k = res.v.kind;
  const good = k === "signed";
  const s = res.v.signedBy[0];
  return (
    <div className="grid gap-2" data-testid="verdict" data-kind={k}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`grid h-10 w-10 place-items-center rounded-full ${good ? "bg-lime text-black" : "bg-risk/90 text-black"}`}>{good ? <CheckIcon size={20} /> : <CloseIcon size={20} />}</span>
        <h2 className="ql-h3">{HEADLINE[k](res.handle)}</h2>
      </div>
      <p className="ql-body">
        <span className="ql-mono ql-break text-ink">{res.token.address}</span>
        {res.token.symbol ? ` · symbol ${res.token.symbol}` : ""}
        {res.token.name ? ` · name ${res.token.name}` : ""} (names come from the token contract and are not checked).
      </p>
      {k === "signed" && s ? (
        <p className="ql-body">
          Announced by signer{" "}
          <Link className="ql-link ql-mono" href={`/signer/${s.signer}`}>
            {shortAddress(s.signer)}
          </Link>{" "}
          {age(now() - s.announcement.announcedAt)} ago (version {s.announcement.version}); the signer&apos;s claim on @{res.handle} is {age(now() - s.registeredAt)} old and its X post was checked.
        </p>
      ) : null}
      {k === "revoked" ? <p className="ql-body">@{res.handle}&apos;s proven signer announced this address before and has revoked it. Treat it as not theirs now.</p> : null}
      {k === "not-signed" ? <p className="ql-body">@{res.handle} has a proven signer, and that signer did not announce this address. The addresses it did announce are listed below.</p> : null}
      {k === "no-proven-signer" ? <p className="ql-body">Someone claimed @{res.handle}, but no claim is backed by a post from that account. A claim without a proof proves nothing.</p> : null}
      {k === "no-claims" ? <p className="ql-body">Nobody has claimed this handle on QLOCK, so there is nothing to compare against. Not being registered is not proof of anything either way.</p> : null}
      {k === "unknown" ? <p className="ql-body">X could not be read from our server just now, so no claim could be proven. Try again, or open the posts below yourself.</p> : null}
      {res.v.unprovenAnnounced.length ? (
        <div className="ql-alert grid gap-1" data-testid="unproven-announced">
          <p className="font-semibold">
            Announced by {res.v.unprovenAnnounced.length === 1 ? "an address" : `${res.v.unprovenAnnounced.length} addresses`} that claim{res.v.unprovenAnnounced.length === 1 ? "s" : ""} @{res.handle} but{" "}
            {res.v.unprovenAnnounced.length === 1 ? "has" : "have"} NO valid X proof: not linked to the account.
          </p>
          <p className="ql-small">
            {res.v.unprovenAnnounced.slice(0, 5).map((r, i) => (
              <span key={r.id}>
                {i ? ", " : ""}
                <Link className="ql-link ql-mono" href={`/signer/${r.signer}`}>
                  {shortAddress(r.signer)}
                </Link>{" "}
                (claim #{r.id})
              </span>
            ))}
            . Anyone can claim any handle; this does not make the address the project&apos;s.
          </p>
        </div>
      ) : null}
      {res.v.warnings
        .filter((w) => !w.includes("NO valid X proof"))
        .map((w) => (
          <p key={w} className="ql-small ql-warn">
            {w}
          </p>
        ))}
    </div>
  );
}

function ClaimTable({ res }: { res: Result }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="ql-table" data-testid="claims">
        <thead>
          <tr>
            <th>Claim</th>
            <th>Signer</th>
            <th>Age</th>
            <th>X proof</th>
            <th>This CA</th>
          </tr>
        </thead>
        <tbody>
          {[...res.rows]
            .sort((a, b) => Number(res.proofs[b.id]?.status === "proven") - Number(res.proofs[a.id]?.status === "proven") || a.id - b.id)
            .slice(0, 40)
            .map((r) => {
            const p = res.proofs[r.id];
            return (
              <tr key={r.id}>
                <td className="ql-mono">#{r.id}{r.retiredAt ? <span className="ql-chip ml-2">retired</span> : null}</td>
                <td>
                  <Link className="ql-link ql-mono" href={`/signer/${r.signer}`}>
                    {shortAddress(r.signer)}
                  </Link>
                </td>
                <td className="whitespace-nowrap">key registered {hoursAgo(now(), r.registeredAt)}</td>
                <td>
                  <span title={p ? STATUS_WORDS[p.status] : undefined}>{proofChip(p?.status)}</span>
                  {p?.postUrl ? (
                    <a className="ql-link ml-2 inline-flex items-center gap-1 text-[13px]" href={p.postUrl} target="_blank" rel="noreferrer">
                      post <ExternalIcon size={11} />
                    </a>
                  ) : null}
                  {p && p.status === "proven" ? (
                    <span className="ql-small block">
                      account id {p.accountId ?? "not given"}
                      {p.createdAt ? `, posted ${utc(p.createdAt)}` : ""}
                      {p.edited ? ", edited" : ""}, checked {utc(p.checkedAt)}
                      {p.mirror ? <span className="block">{mirrorNote(p.mirror)}</span> : null}
                    </span>
                  ) : p && p.status !== "unreachable" && r.proofPostId !== "0" ? (
                    <span className="ql-small block">proof no longer valid or never valid (checked {utc(p.checkedAt)})</span>
                  ) : null}
                </td>
                <td>{r.announcement.active ? <span className="ql-chip good">announced v{r.announcement.version}</span> : r.announcement.version ? <span className="ql-chip">revoked</span> : <span className="ql-chip">no</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {res.rows.length > 40 ? <p className="ql-small mt-2">{res.rows.length - 40} more claims not checked on X here; open the handle page.</p> : null}
    </div>
  );
}

function SlhLine({ slh, signed }: { slh: SlhCheck | null; signed: boolean }) {
  if (!signed) return <p className="ql-small mt-1">Not run: there is no signed announcement to check.</p>;
  if (!slh || slh.state === "none") return <p className="ql-small mt-1" data-testid="slh-none">This announcement carries no SLH-DSA signature (it is optional). The result above rests on the EVM record and the X proof.</p>;
  if (slh.state === "valid")
    return (
      <p className="ql-small mt-1 text-ink" data-testid="slh-valid">
        Valid: {slh.signatureBytes.toLocaleString("en-US")}-byte SLH-DSA-SHA2-128s signature from{" "}
        <a className="ql-link ql-mono" href={explorerTx(slh.tx)} target="_blank" rel="noreferrer">
          {shortAddress(slh.tx, 10, 6)}
        </a>{" "}
        verified in this browser in {slh.ms} ms against key <span className="ql-mono">{shortAddress(slh.publicKey, 10, 6)}</span>.
      </p>
    );
  if (slh.state === "invalid") return <p className="ql-small mt-1 text-risk" data-testid="slh-invalid">Invalid: {slh.reason}</p>;
  return <p className="ql-small mt-1 ql-warn">Not checked: {slh.reason}</p>;
}

function ProvenTokens({ res }: { res: Result }) {
  const active = res.provenTokens.filter((t) => t.active);
  return (
    <div className="mt-5 grid gap-2" data-testid="proven-tokens">
      <p className="font-semibold">Contract addresses @{res.handle}&apos;s proven signer did announce</p>
      {active.length === 0 ? <p className="ql-small">None active right now.</p> : null}
      {active.map((t) => {
        const twin = sameSymbol(t.symbol, res.token.symbol);
        return (
          <div key={t.signer + t.token} className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 ${twin ? "border-lime" : "border-line"}`}>
            <Link className="ql-link ql-mono ql-break" href={`/check?ca=${t.token}&handle=${res.handle}`}>
              {t.token}
            </Link>
            {t.symbol ? <span className="ql-chip">{t.symbol}</span> : null}
            {twin ? <span className="ql-chip good">same symbol as the pasted address</span> : null}
          </div>
        );
      })}
    </div>
  );
}
