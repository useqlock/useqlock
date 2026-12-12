import Link from "next/link";
import { BRAND, CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, POWERS, registryLive } from "@/config/contracts";
import { LOCKS_NOTHING, NOT_A_GUARANTEE, SLH_NOTE, WHERE } from "@/lib/qlock/copy";
import { proofPostText } from "@/lib/qlock/message";
import { faqLd, ldJson, pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/docs", title: "How QLOCK works", description: "Handle claims, the X proof post, announcements, revokes, the optional SLH-DSA signature, and where each check runs: EVM, the QLOCK server, your browser." });

const FAQ = [
  { q: "Does a signed CA say anything about the token itself?", a: NOT_A_GUARANTEE },
  { q: "Does QLOCK lock liquidity or tokens?", a: LOCKS_NOTHING },
  { q: "Can someone else claim my handle?", a: "Yes, anyone can claim any handle, and every claim is listed. A claim counts only when the X post it names was written by that handle and contains the claimer's address. An impostor cannot post from your account." },
  { q: "What if our X account is taken over?", a: "The attacker can post a new address and claim the handle with a new key. QLOCK shows every proven key with its age, warns when there is more than one or when one is less than 7 days old, and you can retire a claim and revoke announcements from the old key's wallet at any time." },
  { q: "Do I need the $QLOCK token?", a: "No. Checking is free and needs no wallet. Registering and announcing cost only Robinhood Chain gas. Token features are a Concept." },
];

export default function Docs() {
  return (
    <div className="ql-wrap grid max-w-[900px] gap-14 pb-24 pt-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(faqLd(FAQ))} />
      <div className="grid gap-3">
        <h1 className="ql-h1 ql-rise">How {BRAND.name} works</h1>
        <p className="ql-lead ql-rise">{LOCKS_NOTHING}</p>
      </div>

      <section className="grid gap-3" id="flow">
        <h2 className="ql-h2">The flow</h2>
        <ol className="ql-body grid list-decimal gap-2 pl-5 text-[17px] leading-7">
          <li>A project connects its signer wallet and calls <span className="ql-mono">register(handle, proofPostId)</span>. The wallet is now a signer claiming that handle.</li>
          <li>The project posts the proof text from its official X account and names the post (in the same call, or later with <span className="ql-mono">setProofPost</span>).</li>
          <li>For each real contract address it calls <span className="ql-mono">announce(token, noteHash, slhSignature)</span>: one transaction each. <span className="ql-mono">revoke(token)</span> withdraws one.</li>
          <li>A buyer pastes a CA and a handle on <Link className="ql-link" href="/check">/check</Link>: the result is &ldquo;signed by @handle&rdquo;, &ldquo;revoked&rdquo; or &ldquo;not signed&rdquo; with the addresses the handle did sign.</li>
        </ol>
      </section>

      <section className="grid gap-4" id="where">
        <h2 className="ql-h2">Where each check runs</h2>
        <div className="grid gap-3">
          <p className="ql-body"><b className="text-ink">EVM.</b> {WHERE.evm}</p>
          <p className="ql-body"><b className="text-ink">Our server.</b> {WHERE.server} The server only ever fetches the post id a claim stores on chain, from fixed hosts, so it cannot be pointed at other sites.</p>
          <p className="ql-body"><b className="text-ink">Your browser.</b> {WHERE.browser}</p>
        </div>
      </section>

      <section className="grid gap-3" id="proof-post">
        <h2 className="ql-h2">The X proof post</h2>
        <p className="ql-body">The post must be written by the claimed handle (its handle at the time of the check) and contain the proof line: chain id, registry address, signer address and handle. A post for another signer, registry or chain does not count, and a renamed account stops proving its old handle. Text to post:</p>
        <pre className="ql-note ql-mono ql-break whitespace-pre-wrap text-ink">{proofPostText({ handle: "project", signer: "0x<signer address>", registry: CONTRACTS.registry || "0x<registry address>", chainId: CHAIN.id })}</pre>
        <p className="ql-body">
          The server reads the post from X&apos;s public embed endpoint and X&apos;s syndication endpoint (which also gives the numeric account id and the post time). If X says the post is gone, it is not found and no
          mirror is asked; only when neither of X&apos;s endpoints can be reached are two public read-only mirrors tried, and the result then names the mirror it came from. If two sources name different authors, the claim is not proven. Results are cached for 10 minutes (1 minute when X could not be read). A deleted
          or protected post stops counting at the next check; an edited post is read as it is now.
        </p>
      </section>

      <section className="grid gap-3" id="keys">
        <h2 className="ql-h2">Several claims, key age and history</h2>
        <p className="ql-body">
          Claiming a handle reserves nothing, so there is no slot to occupy and nothing to buy back. Every claim of a handle is listed with its date. Only active, proven claims count. If the
          account posts a second address, both are proven: the check says so, and says when a proven key is less than 7 days old, because that is also what a takeover looks like. A signer
          can retire a claim; its announcements stay on record but no longer count. When a handle has more than 40 claims, the check reads X for the 40 most relevant (active, announced this
          address, named a post) and the handle page lists all of them.
        </p>
      </section>

      <section className="grid gap-3" id="slh-dsa">
        <h2 className="ql-h2">The optional SLH-DSA layer</h2>
        <p className="ql-body">{SLH_NOTE}</p>
        <ul className="ql-body grid list-disc gap-1.5 pl-5">
          <li>Parameter set: SLH-DSA-SHA2-128s, pure interface, empty context (FIPS 205). Public key 32 bytes, signature 7,856 bytes.</li>
          <li>Signed bytes: &ldquo;QLOCK-CA-V1&rdquo; ‖ chain id (32 bytes) ‖ registry address ‖ signer address ‖ contract address (103 bytes). The same bytes come from the contract&apos;s <span className="ql-mono">slhMessage(signer, token)</span>.</li>
          <li>Keys are made and kept in the signer&apos;s browser, encrypted (AES-256-GCM under a PBKDF2-SHA512 passphrase key) with a backup download. The site never receives a secret key.</li>
          <li>The full signature is in the Announced event; the contract stores its keccak256 hash and the key. The check reads the transaction receipt, compares the hash, then verifies.</li>
          <li>
            Library: the noble post-quantum library by Paul Miller (MIT), tested in this repository against NIST ACVP vectors for this parameter set. Standard:{" "}
            <a className="ql-link" href="https://csrc.nist.gov/pubs/fips/205/final" target="_blank" rel="noreferrer">NIST FIPS 205</a>.
          </li>
        </ul>
      </section>

      <section className="grid gap-3" id="contract">
        <h2 className="ql-h2">The contract</h2>
        <p className="ql-body">
          QlockRegistry on {CHAIN.name} (chain id {CHAIN.id}):{" "}
          {registryLive() ? (
            <a className="ql-link ql-mono ql-break" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">{CONTRACTS.registry}</a>
          ) : (
            "not deployed yet"
          )}
          . Fixed rules: handles of 1 to 15 characters (A-Z, a-z, 0-9, _), stored lower-case; SLH-DSA signatures exactly 7,856 bytes; list pages of at most 100 rows; only addresses with
          contract code can be announced. No fee, no bond, no owner, no pause, no upgrade; it holds no funds.
        </p>
        <h3 className="ql-h3 mt-2">Who can do what</h3>
        <ul className="ql-body grid list-disc gap-2 pl-5">
          {POWERS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      <section className="grid gap-3" id="limits">
        <h2 className="ql-h2">Data sources and limits</h2>
        <ul className="ql-body grid list-disc gap-2 pl-5">
          <li>Chain data: the {CHAIN.name} RPC, read through this site&apos;s read-only relay (it forwards reads, never transactions). Event history: getLogs on the official RPC from the deploy block.</li>
          <li>X posts: X&apos;s public embed and syndication endpoints; two public read-only mirrors only when neither of those can be reached (the result names the mirror). If every source fails, the result says &ldquo;X not reachable&rdquo; and never counts as proven.</li>
          <li>Token names and symbols come from the token contracts themselves and are not checked. Symbols are compared trimmed and case-insensitive after removing invisible characters.</li>
          <li>{NOT_A_GUARANTEE}</li>
        </ul>
      </section>

      <section className="grid gap-4" id="faq">
        <h2 className="ql-h2">Questions</h2>
        {FAQ.map((f) => (
          <div key={f.q} className="grid gap-1 border-t border-line pt-4">
            <h3 className="text-[18px] font-bold">{f.q}</h3>
            <p className="ql-body">{f.a}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
