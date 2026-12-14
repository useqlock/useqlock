"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { encodeFunctionData, keccak256, toHex, type Hex } from "viem";
import { CHAIN, explorerTx, isAddress, shortAddress } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { REGISTRY_ABI } from "@/lib/abi";
import { explain, read, rpcCall, waitForReceipt } from "@/lib/client";
import { bytesToHex, hexToBytes, normalizeHandle, parsePostId, proofPostText, slhMessage, SLH_SIGNATURE_BYTES } from "@/lib/qlock/message";
import { slhKeygen, slhSign, slhVerify } from "@/lib/qlock/slh";
import { openKey, parseKeyFile, sealKey, type KeyFile } from "@/lib/qlock/keyfile";
import { listKeys, saveKey } from "@/lib/qlock/keystore";
import { signerAnnouncements, tokenInfo } from "@/lib/qlock/browser";
import { ProofBadge } from "@/components/check/ProofBadge";
import { utc } from "@/lib/format";

type Reg = { id: number; handleHash: string; registeredAt: number; retiredAt: number; proofPostId: string };
type Tx = { label: string; data: Hex };
type Sent = { label: string; hash: string; state: "pending" | "ok" | "failed" | "slow" };

const ZERO32 = `0x${"0".repeat(64)}`;

/** Shows the exact call a button would send and runs it as eth_call from any signer address (dry run, no wallet needed). */
function DryRun({ tx, from }: { tx: Tx | null; from: string | null }) {
  const [as, setAs] = useState("");
  const [out, setOut] = useState<string | null>(null);
  if (!tx) return null;
  const bytes = (tx.data.length - 2) / 2;
  const sender = (as.trim() || from || "").toLowerCase();
  const runDry = async () => {
    setOut("Running…");
    try {
      await rpcCall<string>("eth_call", [{ from: sender, to: CONTRACTS.registry, data: tx.data }, "latest"]);
      setOut(`Would succeed if sent now from ${shortAddress(sender)} (eth_call on ${CHAIN.name}; nothing was sent).`);
    } catch (e) {
      setOut(`Would fail: ${explain(e)}`);
    }
  };
  return (
    <details className="ql-note mt-3" data-testid="dry-run">
      <summary className="cursor-pointer text-ink">Dry run: the exact call ({bytes.toLocaleString("en-US")} bytes of call data)</summary>
      <p className="mt-2">
        To <span className="ql-mono">{CONTRACTS.registry || "QlockRegistry (not deployed yet)"}</span>, {tx.label}.
      </p>
      <p className="ql-mono ql-break mt-2 max-h-40 overflow-auto text-[12px]">{tx.data.length > 900 ? `${tx.data.slice(0, 900)}… (${bytes} bytes)` : tx.data}</p>
      {registryLive() ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input className="ql-field ql-mono max-w-[440px] !min-h-[38px] text-[13px]" placeholder={from ?? "signer address to run it as"} value={as} onChange={(e) => setAs(e.target.value)} data-testid="dry-from" />
          <button type="button" className="ql-btn ql-btn-ghost ql-btn-sm" disabled={!isAddress(sender)} onClick={() => void runDry()} data-testid="dry-call">
            Run as eth_call
          </button>
          {out ? <span className="ql-small" data-testid="dry-out">{out}</span> : null}
        </div>
      ) : null}
    </details>
  );
}

export function AnnounceDesk() {
  const w = useWallet();
  const { open } = useWalletModal();
  const me = w.address?.toLowerCase() ?? null;
  const live = registryLive();

  const [regs, setRegs] = useState<Reg[]>([]);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [chainKey, setChainKey] = useState<string>(ZERO32);
  const [mine, setMine] = useState<{ token: string; active: boolean; version: number; symbol: string | null }[]>([]);
  const [sent, setSent] = useState<Sent[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // form state
  const [handle, setHandle] = useState("");
  const [post, setPost] = useState("");
  const [token, setToken] = useState("");
  const [note, setNote] = useState("");
  const [withSlh, setWithSlh] = useState(false);
  const [pass, setPass] = useState("");
  const [keys, setKeys] = useState<KeyFile[]>([]);
  const [fresh, setFresh] = useState<KeyFile | null>(null);
  const [setPostFor, setSetPostFor] = useState<Record<number, string>>({});

  const refresh = useCallback(async () => {
    if (!live || !me) return;
    try {
      const [rows, ids] = await read<[{ signer: string; handleHash: string; registeredAt: bigint; proofPostId: bigint; retiredAt: bigint }[], bigint[]]>({
        to: CONTRACTS.registry,
        abi: REGISTRY_ABI,
        fn: "signerRegistrations",
        args: [me, 0n, 100n],
      });
      setRegs(rows.map((r, i) => ({ id: Number(ids[i]), handleHash: r.handleHash, registeredAt: Number(r.registeredAt), retiredAt: Number(r.retiredAt), proofPostId: r.proofPostId.toString() })));
      setChainKey((await read<string>({ to: CONTRACTS.registry, abi: REGISTRY_ABI, fn: "slhPublicKeyOf", args: [me] })).toLowerCase());
      const list = await signerAnnouncements(me);
      const metas = await Promise.all(list.map((x) => tokenInfo(x.token).catch(() => null)));
      setMine(list.map((x, i) => ({ token: x.token, active: x.active, version: x.version, symbol: metas[i]?.symbol ?? null })));
      const idx = (await fetch("/api/registry?fresh=1", { cache: "no-store" }).then((r) => r.json()).catch(() => null)) as { handles?: Record<string, string> } | null;
      if (idx?.handles) setHandles(idx.handles);
    } catch (e) {
      setErr(explain(e));
    }
  }, [live, me]);

  useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(t);
  }, [refresh]);
  useEffect(() => {
    listKeys()
      .then(setKeys)
      .catch(() => setKeys([]));
  }, []);

  const send = async (tx: Tx) => {
    setErr(null);
    if (!live) return setErr("QlockRegistry is not deployed yet. The dry run above shows the exact call; nothing can be sent until the contract exists.");
    if (!me) return open();
    setBusy(true);
    try {
      const hash = await w.sendTransaction({ to: CONTRACTS.registry, data: tx.data });
      setSent((s) => [{ label: tx.label, hash, state: "pending" }, ...s]);
      const slow = setTimeout(() => setSent((s) => s.map((x) => (x.hash === hash && x.state === "pending" ? { ...x, state: "slow" } : x))), 60_000);
      const r = await waitForReceipt(hash, 180_000).catch(() => null);
      clearTimeout(slow);
      setSent((s) => s.map((x) => (x.hash === hash ? { ...x, state: r ? (r.ok ? "ok" : "failed") : "slow" } : x)));
      await refresh();
    } catch (e) {
      setErr(explain(e));
    } finally {
      setBusy(false);
    }
  };

  // ---- calls (built even without a wallet, for the dry run)
  const h = normalizeHandle(handle);
  const postId = post.trim() ? parsePostId(post) : 0n;
  const registerTx: Tx | null = h && postId !== null ? { label: `register("${h}", ${postId})`, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "register", args: [h, postId] }) } : null;
  const tokenOk = isAddress(token.trim());
  const noteHash = note.trim() ? keccak256(toHex(note.trim())) : (ZERO32 as Hex);
  const [slhSig, setSlhSig] = useState<{ token: string; sig: Hex } | null>(null);
  const sigForToken = slhSig && tokenOk && slhSig.token === token.trim().toLowerCase() ? slhSig.sig : null;
  const announceTx: Tx | null = tokenOk
    ? { label: `announce(${shortAddress(token.trim())}, ${note.trim() ? "noteHash" : "0x0"}, ${sigForToken ? `${SLH_SIGNATURE_BYTES}-byte SLH-DSA signature` : "no signature"})`, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "announce", args: [token.trim() as `0x${string}`, noteHash, sigForToken ?? "0x"] }) }
    : null;

  const unlocked = keys.find((k) => k.publicKey === chainKey) ?? null;

  const makeKey = async () => {
    setErr(null);
    try {
      const k = slhKeygen();
      const file = await sealKey(k.secretKey, k.publicKey, pass);
      k.secretKey.fill(0);
      await saveKey(file);
      setKeys(await listKeys());
      setFresh(file);
      setPass("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const download = (file: KeyFile) => {
    const blob = new Blob([JSON.stringify(file, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `qlock-slh-key-${file.publicKey.slice(2, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5_000);
  };

  const importKey = async (f: File) => {
    try {
      const k = parseKeyFile(await f.text());
      await saveKey(k);
      setKeys(await listKeys());
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const signNow = async () => {
    setErr(null);
    if (!me || !tokenOk || !unlocked || !live) return;
    setBusy(true);
    try {
      const sk = await openKey(unlocked, pass);
      const msg = slhMessage({ chainId: CHAIN.id, registry: CONTRACTS.registry, signer: me, token: token.trim() });
      const sig = slhSign(msg, sk);
      sk.fill(0);
      if (!slhVerify(sig, msg, hexToBytes(unlocked.publicKey))) throw new Error("The signature did not verify in this browser; nothing was attached.");
      setSlhSig({ token: token.trim().toLowerCase(), sig: bytesToHex(sig) });
      setPass("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const active = regs.filter((r) => !r.retiredAt);

  return (
    <div className="grid gap-8">
      {!live ? (
        <p className="ql-note" data-testid="announce-off">
          QlockRegistry is not deployed yet, so nothing can be sent. Every step below still builds its exact call (dry run) so you can read what would be signed.
        </p>
      ) : null}
      {!me ? (
        <div className="ql-panel flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="ql-body">Connect the wallet that will sign for your project. It pays only {CHAIN.name} gas; there is no fee.</p>
          <button type="button" className="ql-btn" onClick={open} data-testid="announce-connect">
            Connect
          </button>
        </div>
      ) : null}
      {err ? (
        <p className="ql-alert" role="alert" data-testid="announce-error">
          {err}
        </p>
      ) : null}
      {sent.length ? (
        <div className="ql-panel grid gap-2 p-4" data-testid="sent">
          {sent.map((s) => (
            <p key={s.hash} className="ql-small">
              {s.label}:{" "}
              <a className="ql-link ql-mono" href={explorerTx(s.hash)} target="_blank" rel="noreferrer">
                {shortAddress(s.hash, 10, 6)}
              </a>{" "}
              {s.state === "pending" ? "waiting for the block…" : s.state === "ok" ? "confirmed" : s.state === "failed" ? "reverted" : "no receipt after 60 s: the wallet may not have broadcast it. Check the explorer before sending again."}
            </p>
          ))}
        </div>
      ) : null}

      {/* 1. claim */}
      <section className="ql-panel grid gap-4 p-5 md:p-7" data-testid="step-register">
        <div className="grid gap-1.5">
          <p className="ql-label">Step 01</p>
          <h2 className="ql-h3">Claim your X handle</h2>
        </div>
        <p className="ql-body">
          The connected wallet becomes a signer for the handle. Claiming reserves nothing (others can claim the same handle); it counts once the official account posts the text below.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="ql-label">X handle</span>
            <input className="ql-field" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@project" data-testid="reg-handle" />
          </label>
          <label className="grid gap-1.5">
            <span className="ql-label">Proof post link (optional now)</span>
            <input className="ql-field" value={post} onChange={(e) => setPost(e.target.value)} placeholder="https://x.com/project/status/…" data-testid="reg-post" />
          </label>
        </div>
        {handle && !h ? <p className="ql-small ql-warn">1 to 15 letters, digits or underscores.</p> : null}
        {post && postId === null ? <p className="ql-small ql-warn">Paste a post link (x.com/&lt;handle&gt;/status/&lt;number&gt;) or the post number.</p> : null}
        <div className="ql-note">
          <p className="ql-label">Post this from @{h ?? "project"}</p>
          <p className="ql-mono ql-break mt-2 whitespace-pre-wrap text-ink" data-testid="proof-text">
            {proofPostText({ handle: h ?? "project", signer: me ?? "<your signer address>", registry: CONTRACTS.registry || "<registry address>", chainId: CHAIN.id })}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="ql-btn" disabled={busy || !registerTx} onClick={() => registerTx && send(registerTx)} data-testid="reg-send">
            {me ? "Claim handle" : "Connect to claim"}
          </button>
        </div>
        <DryRun tx={registerTx} from={me} />
        {regs.length ? (
          <div className="grid gap-2">
            <p className="ql-label">Your claims</p>
            {regs.map((r) => (
              <div key={r.id} className="ql-card grid gap-3 p-4" data-testid="my-claim">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="ql-mono text-faint">#{r.id}</span>
                  <span className="font-bold">{handles[r.handleHash] ? `@${handles[r.handleHash]}` : shortAddress(r.handleHash, 10, 6)}</span>
                  <span className="ql-small">claimed {utc(r.registeredAt)}</span>
                  {r.retiredAt ? <span className="ql-chip">retired</span> : <ProofBadge id={r.id} />}
                </div>
                {!r.retiredAt ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input className="ql-field max-w-[420px] !min-h-[40px]" placeholder="new proof post link" value={setPostFor[r.id] ?? ""} onChange={(e) => setSetPostFor((m) => ({ ...m, [r.id]: e.target.value }))} />
                    <button
                      type="button"
                      className="ql-btn ql-btn-ghost ql-btn-sm"
                      disabled={busy || !parsePostId(setPostFor[r.id] ?? "")}
                      onClick={() => {
                        const id = parsePostId(setPostFor[r.id] ?? "");
                        if (id) void send({ label: `setProofPost(${r.id}, ${id})`, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "setProofPost", args: [BigInt(r.id), id] }) });
                      }}
                      data-testid="set-post"
                    >
                      Set proof post
                    </button>
                    <button type="button" className="ql-btn ql-btn-ghost ql-btn-sm" disabled={busy} onClick={() => send({ label: `retire(${r.id})`, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "retire", args: [BigInt(r.id)] }) })} data-testid="retire">
                      Retire claim
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* 2. optional SLH-DSA key */}
      <section className="ql-panel grid gap-4 p-5 md:p-7" data-testid="step-slh">
        <div className="grid gap-1.5">
          <p className="ql-label">Step 02</p>
          <h2 className="ql-h3">Optional: an SLH-DSA key</h2>
        </div>
        <p className="ql-body">
          Made in this browser with the noble post-quantum library (SLH-DSA-SHA2-128s, FIPS 205). The secret key is stored here, encrypted under your passphrase (AES-256-GCM, PBKDF2-SHA512); it
          never leaves this browser unless you download the backup. Only the 32-byte public key goes on chain.
        </p>
        <p className="ql-small">
          Key on chain for this wallet: {chainKey !== ZERO32 ? <span className="ql-mono ql-break text-ink">{chainKey}</span> : "none"}
          {chainKey !== ZERO32 ? (unlocked ? " · its encrypted secret key is in this browser" : " · its secret key is NOT in this browser (import the backup to sign)") : ""}
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1.5">
            <span className="ql-label">Passphrase (10+ characters)</span>
            <input className="ql-field max-w-[320px]" type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" data-testid="slh-pass" />
          </label>
          <button type="button" className="ql-btn ql-btn-ghost" disabled={busy || pass.length < 10} onClick={makeKey} data-testid="slh-make">
            Make a new key here
          </button>
          <label className="ql-btn ql-btn-ghost cursor-pointer">
            Import a backup
            <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importKey(e.target.files[0])} />
          </label>
        </div>
        {keys.length ? (
          <div className="grid gap-2">
            {keys.map((k) => (
              <div key={k.publicKey} className="flex flex-wrap items-center gap-3 text-[14px]">
                <span className="ql-mono">{shortAddress(k.publicKey, 10, 6)}</span>
                {k.publicKey === chainKey ? <span className="ql-chip good">on chain</span> : <span className="ql-chip">not on chain</span>}
                <button type="button" className="ql-link" onClick={() => download(k)}>
                  download backup
                </button>
                {k.publicKey !== chainKey ? (
                  <button type="button" className="ql-btn ql-btn-outline ql-btn-sm" disabled={busy} onClick={() => send({ label: "setSlhKey", data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "setSlhKey", args: [k.publicKey as Hex] }) })} data-testid="slh-set">
                    Put this key on chain
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        {fresh ? <p className="ql-small ql-warn">New key made. Download the backup now: clearing this site&apos;s data deletes it from the browser.</p> : null}
      </section>

      {/* 3. announce */}
      <section className="ql-panel grid gap-4 p-5 md:p-7" data-testid="step-announce">
        <div className="grid gap-1.5">
          <p className="ql-label">Step 03</p>
          <h2 className="ql-h3">Announce a contract address</h2>
        </div>
        <p className="ql-body">Needs an active claim. One transaction per address. Announcing does not make a token good; it records that this signer says the address is the project&apos;s.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="ql-label">Contract address</span>
            <input className="ql-field ql-mono" value={token} onChange={(e) => setToken(e.target.value)} placeholder="0x…" data-testid="ann-token" />
          </label>
          <label className="grid gap-1.5">
            <span className="ql-label">Note (optional; only its keccak256 hash goes on chain)</span>
            <input className="ql-field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. launch post link" maxLength={280} data-testid="ann-note" />
          </label>
        </div>
        <label className="flex items-center gap-2 text-[15px]">
          <input type="checkbox" checked={withSlh} onChange={(e) => setWithSlh(e.target.checked)} data-testid="ann-withslh" /> Add an SLH-DSA signature (needs your key on chain and in this browser)
        </label>
        {withSlh ? (
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1.5">
              <span className="ql-label">Key passphrase</span>
              <input className="ql-field max-w-[320px]" type="password" value={pass} onChange={(e) => setPass(e.target.value)} data-testid="ann-pass" />
            </label>
            <button type="button" className="ql-btn ql-btn-ghost" disabled={busy || !unlocked || !tokenOk || !me || !live || pass.length < 10} onClick={signNow} data-testid="ann-sign">
              Sign in this browser
            </button>
            <span className="ql-small">{sigForToken ? `Signed: ${SLH_SIGNATURE_BYTES.toLocaleString("en-US")} bytes, verified here before attaching.` : !unlocked ? "No matching key in this browser." : "Not signed yet."}</span>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="ql-btn" disabled={busy || !announceTx || (withSlh && !sigForToken)} onClick={() => announceTx && send(announceTx)} data-testid="ann-send">
            {me ? "Announce" : "Connect to announce"}
          </button>
          {!active.length && me && live ? <span className="ql-small ql-warn">This wallet has no active claim yet: claim a handle first.</span> : null}
        </div>
        <DryRun tx={announceTx} from={me} />
      </section>

      {/* 4. revoke */}
      <section className="ql-panel grid gap-4 p-5 md:p-7" data-testid="step-revoke">
        <div className="grid gap-1.5">
          <p className="ql-label">Step 04</p>
          <h2 className="ql-h3">Your announcements</h2>
        </div>
        {!me ? <p className="ql-body">Connect to list them. Anyone can see them on your signer page.</p> : null}
        {me && mine.length === 0 ? <p className="ql-body">None yet.</p> : null}
        {mine.map((m) => (
          <div key={m.token} className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <span className="ql-mono ql-break">{m.token}</span>
            {m.symbol ? <span className="ql-chip">{m.symbol}</span> : null}
            {m.active ? <span className="ql-chip good">announced v{m.version}</span> : <span className="ql-chip">revoked</span>}
            {m.active ? (
              <button type="button" className="ql-btn ql-btn-ghost ql-btn-sm" disabled={busy} onClick={() => send({ label: `revoke(${shortAddress(m.token)})`, data: encodeFunctionData({ abi: REGISTRY_ABI, functionName: "revoke", args: [m.token as `0x${string}`] }) })} data-testid="revoke">
                Revoke
              </button>
            ) : null}
          </div>
        ))}
        {me ? (
          <Link className="ql-link w-fit" href={`/signer/${me}`}>
            Your public signer page
          </Link>
        ) : null}
      </section>
    </div>
  );
}
