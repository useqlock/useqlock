import Link from "next/link";
import { BRAND, CHAIN } from "@/config/brand";
import { registryLive } from "@/config/contracts";
import { RegistryStats } from "@/components/site/Live";
import { HeroMark3D } from "@/components/site/HeroMark3D";
import { Mark } from "@/components/site/Mark";
import { ArrowRight } from "@/components/site/Icons";
import { Chip, IcoAt, IcoBrowser, IcoChain, IcoFree, IcoHash, IcoHistory, IcoKey, IcoLayers, IcoLock, IcoMirror, IcoNoKey, IcoPen, IcoPost, IcoScan, IcoServer, IcoTick, IsoArt, Phone } from "@/components/home/Art";
import { QuoteSlider, ResultAccordion, RotatingWord, TabPanel, UseCaseSlider } from "@/components/home/Interactive";
import { LOCKS_NOTHING, NOT_A_GUARANTEE, SLH_NOTE, TAKEOVER_ANSWER, WHERE } from "@/lib/qlock/copy";
import { NEW_KEY_HOURS } from "@/lib/qlock/verdict";
import { HOME_DESCRIPTION, HOME_TITLE, pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/", title: HOME_TITLE, description: HOME_DESCRIPTION });

const Arrow = () => (
  <span className="arr inline-flex">
    <ArrowRight size={16} />
  </span>
);

/** Only true, checkable facts scroll here: no client logos, no invented numbers. */
function facts(live: boolean) {
  return [
    CHAIN.name,
    `Chain id ${CHAIN.id}`,
    "No owner",
    "No admin key",
    "No fee",
    "SLH-DSA · FIPS 205",
    "Proof from the project's own X account",
    "Locks nothing",
    live ? "Registry live" : "Registry not deployed yet",
  ];
}

const FLOW = [
  { t: "Register signer", icon: "/art/icon-signer.webp", b: "The project connects a wallet and claims its X handle on chain. Anyone may claim any handle; only a claim backed by a post from that account counts." },
  { t: "Post proof on X", icon: "/art/icon-post.webp", b: "It posts one message from its official account with that wallet's address. Our server reads the post and shows the link, so you can open it yourself." },
  { t: "Announce CA", icon: "/art/icon-announce.webp", b: "Each real contract address costs the project one transaction. If a CA changes, the signer revokes the old one in another; the history stays on chain." },
  { t: "Anyone checks", icon: "/art/icon-check.webp", b: "Buyers paste a CA and a handle and get “signed by @handle”, “revoked” or “not signed”, next to the addresses the handle did sign." },
];

export default function Home() {
  const live = registryLive();
  const list = facts(live);
  return (
    <>
      {/* 1 Hero */}
      <section className="ql-hero">
        <div className="ql-hero-pattern" aria-hidden="true" />
        <div className="ql-hero-glow" aria-hidden="true" />
        <HeroMark3D className="ql-hero-object" />
        <div className="ql-wrap ql-hero-inner">
          <div className="ql-hero-copy">
            <h1 className="ql-h1">
              Signed contract addresses for every <RotatingWord words={["token", "launch", "project", "buyer"]} />
            </h1>
            <p className="ql-hero-lead">{BRAND.tagline}</p>
            <form action="/check" method="get" className="ql-checkbar" role="search" aria-label="Check a contract address">
              <input name="ca" className="ql-mono flex-[1.4]" placeholder="Contract address 0x…" aria-label="Contract address" autoComplete="off" spellCheck={false} maxLength={64} />
              <span className="sep" aria-hidden="true" />
              <input name="handle" className="flex-1" placeholder="@handle" aria-label="X handle" autoComplete="off" spellCheck={false} maxLength={20} />
              <button type="submit" className="ql-btn ql-btn-lg">
                Check a CA <Arrow />
              </button>
            </form>
            <div className="flex flex-wrap gap-3">
              <Link href="/announce" className="ql-btn ql-btn-lg ql-btn-glass">
                Register your project
              </Link>
              <Link href="/docs" className="ql-btn ql-btn-lg ql-btn-glass">
                How it works
              </Link>
            </div>
            <p className="ql-hero-note" data-testid="what-it-is">
              <b>{LOCKS_NOTHING}</b>
            </p>
          </div>
        </div>
        <div className="ql-wrap ql-hero-marquee">
          <div className="ql-marquee" aria-label="Facts about QLOCK">
            <div className="ql-marquee-track">
              {[0, 1].map((copy) => (
                <div key={copy} className="ql-marquee-list" aria-hidden={copy === 1 ? "true" : undefined}>
                  {list.map((f) => (
                    <span key={f} className="ql-marquee-item">
                      {f}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2 Approach: 2x2 cards with 3D icons */}
      <section className="ql-sec ql-light ql-grid-bg">
        <div className="ql-wrap">
          <div className="ql-sechead" data-reveal>
            <p className="ql-eyebrow">How QLOCK works</p>
            <h2 className="ql-h2">{BRAND.slogan} One post and one transaction answer them.</h2>
          </div>
          <div className="ql-solgrid" data-stagger>
            {FLOW.map((c) => (
              <article key={c.t} className="ql-solcard" data-reveal>
                <div className="grid min-w-0 content-start gap-3">
                  <h3 className="ql-h3">{c.t}</h3>
                  <p className="ql-cardp">{c.b}</p>
                </div>
                <img src={c.icon} alt="" width={140} height={140} loading="lazy" decoding="async" className="ql-solicon" />
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3 Dark tabs: where each check runs */}
      <section className="ql-sec ql-dark" id="where">
        <div className="ql-wrap">
          <TabPanel
            tabs={[
              {
                id: "chain",
                label: "On chain",
                art: <IsoArt variant="chain" />,
                items: [
                  { icon: <IcoChain />, t: "Claims and announcements", b: WHERE.evm },
                  { icon: <IcoHistory />, t: "History that stays", b: "Revoke then announce again is version + 1; every step stays in the registry's event log, with the time from the block." },
                  { icon: <IcoNoKey />, t: "No owner, no admin, no fee", b: "QlockRegistry has no owner, admin, pause, upgrade or fee and holds no ETH. Nobody can edit another signer's record." },
                ],
              },
              {
                id: "server",
                label: "On our server",
                art: <IsoArt variant="server" />,
                items: [
                  { icon: <IcoServer />, t: "The X post, read for you", b: WHERE.server },
                  { icon: <IcoMirror />, t: "Mirrors only when X is unreachable", b: "If X says the post is gone, it is not found and no mirror is asked. Only when X cannot be reached are two public mirrors tried, and the result names the one it came from." },
                  { icon: <IcoLock />, t: "Fixed hosts, post id from chain", b: "The server only fetches the post id a claim stores on chain, from fixed hosts, with no redirects. Results are cached for 10 minutes." },
                ],
              },
              {
                id: "browser",
                label: "In your browser",
                art: <IsoArt variant="browser" />,
                items: [
                  { icon: <IcoBrowser />, t: "Signature checked by you", b: WHERE.browser },
                  { icon: <IcoKey />, t: "Keys made in the browser", b: "An SLH-DSA key is random, made in the signer's browser, stored encrypted (AES-256-GCM) with a backup file. It is never derived from a wallet signature." },
                  { icon: <IcoPen />, t: "Your wallet signs every write", b: "Registering, announcing and revoking open in your own wallet for you to read and sign. The QLOCK server never receives a key and never holds funds." },
                ],
              },
            ]}
            cta={
              <Link href="/check" className="ql-btn ql-btn-lg">
                Check a CA
              </Link>
            }
          />
        </div>
      </section>

      {/* 4 Use cases slider */}
      <section className="ql-sec ql-light">
        <div className="ql-wrap">
          <div className="ql-sechead center" data-reveal>
            <h2 className="ql-h2">One registry for every moment a CA changes hands</h2>
            <p className="ql-lead">A tick, a bio and a pinned post can all be copied, and a pinned CA can be edited. An impostor account cannot post from the project&apos;s own account, so it cannot bind a key to it.</p>
          </div>
          <div data-reveal>
            <UseCaseSlider
              slides={[
                { tab: "Launches", t: "A new token launch", b: "Announce the real contract address in one transaction the moment it exists. Anything posted before that is not signed by the handle.", href: "/announce", link: "Register and announce", art: <SlideArt img="/art/icon-announce.webp" /> },
                { tab: "Migrations", t: "Moving to a new contract", b: "Revoke the old address and announce the new one. Buyers see “revoked” on the old CA, and the history stays on chain.", href: "/docs#flow", link: "How revoke works", art: <SlideArt img="/art/seal-back.webp" round /> },
                { tab: "Buyers", t: "A CA in a reply", b: "Paste the address and the handle it should belong to. No wallet, no token: the answer is signed, revoked or not signed.", href: "/check", link: "Check a CA", art: <SlideArt img="/art/icon-check.webp" /> },
                { tab: "Key changes", t: "A new key, or a taken-over account", b: TAKEOVER_ANSWER, href: "/docs#keys", link: "Key age and history", art: <SlideArt img="/art/icon-signer.webp" /> },
                { tab: "Bots and agents", t: "Machine-readable answers", b: "Bots and agents read the same registry through /api/announcement, /api/proof and llms.txt; every route is rate limited.", href: "/docs", link: "Read the docs", art: <SlideArt img="/art/icon-post.webp" /> },
                { tab: "Extra signature", t: "An optional hash-based signature", b: SLH_NOTE, href: "/docs#slh-dsa", link: "How it is checked", art: <SlideArt img="/art/seal-front.webp" round /> },
              ]}
            />
          </div>
        </div>
      </section>

      {/* 5 Flows: proof post + phone */}
      <section className="ql-sec ql-dark ql-flows">
        <div className="ql-wrap ql-split">
          <div className="grid content-start gap-12" data-stagger>
            <div className="grid gap-5" data-reveal>
              <h2 className="ql-h2">One post binds the key to the account</h2>
              <p className="ql-lead">The project claims its handle on chain, then posts one line from its official X account. Our server reads it and shows you the link.</p>
            </div>
            {[
              { icon: <IcoAt />, t: "Claim the handle", b: "register(handle, proofPostId) from the signer wallet. Handles are lower-cased and hashed on chain, so the site and the contract cannot disagree." },
              { icon: <IcoPost />, t: "Post the proof line", b: "From the official account: chain id, registry, signer address and handle. A post for another signer, registry or chain does not count." },
              { icon: <IcoTick />, t: "Name the post", b: "In the same call or later with setProofPost. The post link is always derived as x.com/<handle>/status/<id>, never a free URL." },
            ].map((u) => (
              <div key={u.t} className="ql-usp" data-reveal>
                <span className="ql-usp-ico">{u.icon}</span>
                <div className="grid gap-2">
                  <h3 className="ql-h3">{u.t}</h3>
                  <p className="ql-usp-p">{u.b}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="ql-phonewrap" data-reveal>
            <Phone>
              <p className="ql-ex-label">Example layout, not a real post</p>
              <div className="ql-xpost">
                <div className="flex items-center gap-2.5">
                  <span className="ql-xavatar">
                    <Mark size={18} className="text-lime" />
                  </span>
                  <span className="grid leading-tight">
                    <b className="text-[13px] text-white">Project</b>
                    <span className="text-[12px] text-white/55">@handle</span>
                  </span>
                </div>
                <p className="ql-mono mt-3 text-[11.5px] leading-[18px] text-white/85">
                  QLOCK proof | chain {CHAIN.id} | registry &lt;addr&gt; | signer &lt;addr&gt; | handle @handle
                </p>
              </div>
              <div className="ql-xcheck">
                <span className="ql-dot" /> read on the server · link shown
              </div>
            </Phone>
          </div>
        </div>
      </section>

      {/* 6 Plain statements slider (not testimonials) */}
      <section className="ql-quotesec">
        <div className="ql-fluid" aria-hidden="true" style={{ backgroundImage: "url(/art/fluid-a.webp)" }} />
        <div className="ql-wrap relative">
          <QuoteSlider
            avatar={
              <span className="ql-qavatar">
                <Mark size={30} className="text-lime" />
              </span>
            }
            quotes={[
              { who: "QLOCK docs", what: "What a signed CA means", q: NOT_A_GUARANTEE },
              { who: "QLOCK docs", what: "What QLOCK is not", q: LOCKS_NOTHING },
              { who: "QLOCK docs", what: "If an account is taken over", q: TAKEOVER_ANSWER },
              { who: "QLOCK docs", what: "Free for every buyer", q: `Checking a CA needs no wallet and no token. Projects pay only ${CHAIN.name} gas to register and announce.` },
            ]}
          />
        </div>
      </section>

      {/* 7 Infra: three entry cards */}
      <section className="ql-sec ql-light ql-grid-bg">
        <div className="ql-wrap">
          <div className="ql-sechead center" data-reveal>
            <h2 className="ql-h2">Read it in the browser, the explorer or a script</h2>
            <p className="ql-lead">The same registry answers on the check page, in the event log and through machine-readable routes. Nothing is typed in by hand.</p>
          </div>
          <div className="ql-infragrid" data-stagger>
            {[
              { icon: <IcoScan />, tag: "Check a CA", t: "Signed, revoked or not signed", b: "Paste a CA and a handle. EVM reads in your browser, the X proof on our server, the optional signature verified in your browser.", href: "/check", link: "Open the check" },
              { icon: <IcoLayers />, tag: "Registry log", t: "Every claim, announcement and revoke", b: "The event log of QlockRegistry, newest first, read from the chain when the page loads, with links to each transaction.", href: "/signers", link: "Signers and announcements" },
              { icon: <IcoHash />, tag: "Machine-readable", t: "API, proof and llms.txt", b: "/api/announcement, /api/proof, /api/health and llms.txt give the same answers to bots and agents, rate limited per IP.", href: "/docs", link: "Read the docs" },
            ].map((c) => (
              <Link key={c.tag} href={c.href} className="ql-infracard" data-reveal>
                <span className="ql-infratag">
                  <span className="ql-infraico">{c.icon}</span>
                  {c.tag}
                </span>
                <h3 className="ql-h3">{c.t}</h3>
                <p className="ql-cardp">{c.b}</p>
                <span className="ql-textlink-dark mt-auto">{c.link}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8 Security: chip + 2x2 facts + live numbers */}
      <section className="ql-sec ql-dark">
        <div className="ql-wrap">
          <div className="ql-split ql-split-rev">
            <div data-reveal>
              <Chip />
            </div>
            <div className="grid content-start gap-12">
              <h2 className="ql-h2" data-reveal>
                A record nobody owns, checked in three places
              </h2>
              <div className="ql-uspgrid" data-stagger>
                {[
                  { icon: <IcoNoKey />, t: "Nobody owns it", b: "No owner, admin, pause, upgrade or fee. The contract holds no ETH and never touches a token." },
                  { icon: <IcoHash />, t: "Bound signatures", b: "The optional SLH-DSA message binds chain, registry, signer and token (103 bytes), so a signature cannot be reused by another signer." },
                  { icon: <IcoHistory />, t: "Key age in plain sight", b: `Every proven key shows its age; a key under ${NEW_KEY_HOURS} hours old gets a warning, because that is also what a takeover would add.` },
                  { icon: <IcoFree />, t: "Free to check", b: "Checking needs no wallet and no token. Writing costs only gas, paid by the project's own wallet." },
                ].map((u) => (
                  <div key={u.t} className="grid content-start gap-3" data-reveal>
                    <span className="ql-usp-ico">{u.icon}</span>
                    <h3 className="ql-h3">{u.t}</h3>
                    <p className="ql-usp-p">{u.b}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <RegistryStats
            fixed={[
              [`${NEW_KEY_HOURS} h`, "A newer key gets a warning"],
              ["7,856 B", "SLH-DSA signature, kept in the event"],
              ["103 B", "Signed message, bound to chain and signer"],
            ]}
          />
        </div>
      </section>

      {/* 9 What a check shows: accordion + phone */}
      <section className="ql-sec ql-light ql-grid-bg">
        <div className="ql-wrap">
          <div className="grid max-w-[560px] gap-4" data-reveal>
            <h2 className="ql-h2">What a check shows before you buy</h2>
            <p className="ql-lead">{live ? "Every answer is read when you ask." : "QlockRegistry is not deployed yet: the check runs, and answers once it is."}</p>
          </div>
          <div data-reveal>
            <ResultAccordion
              items={[
                { icon: <IcoTick />, t: "The verdict", b: "Signed by @handle, revoked, or not signed, with the addresses that handle did sign listed under it.", href: "/check", link: "Check a CA", screen: <ScreenVerdict /> },
                { icon: <IcoPost />, t: "The X proof", b: "Which post binds the key, read from X on our server, with the link so you can open it yourself. A claim without a valid proof is never “signed”.", href: "/docs#proof-post", link: "The proof post", screen: <ScreenRow t="X proof" a="post from @handle" b="link shown" /> },
                { icon: <IcoHistory />, t: "Key age and history", b: `Every proven key with its age; a warning when one is under ${NEW_KEY_HOURS} hours old or when there is more than one.`, href: "/docs#keys", link: "Key history", screen: <ScreenRow t="Key age" a="registered N hours ago" b="history on chain" /> },
                { icon: <IcoKey />, t: "The optional signature", b: "If the announcement carries an SLH-DSA signature, your browser verifies it against the signer's key on chain.", href: "/docs#slh-dsa", link: "How it is checked", screen: <ScreenRow t="SLH-DSA" a="verified in this browser" b="key on chain" /> },
              ]}
            />
          </div>
        </div>
      </section>

      {/* 10 Token */}
      <section className="ql-sec ql-dark ql-sec-tight">
        <div className="ql-wrap">
          <div className="ql-tokenhead" data-reveal>
            <div className="grid max-w-[720px] gap-4">
              <h2 className="ql-h2">{BRAND.symbol}, the QLOCK token</h2>
              <p className="ql-lead">QLOCK never needs it: checking is free, and registering or announcing costs only gas. Token features are a Concept.</p>
            </div>
            <div className="ql-coins" aria-hidden="true">
              <img src="/art/seal-front.webp" alt="" width={150} height={150} loading="lazy" className="a" />
              <img src="/brand/qlock-logo.webp" alt="" width={150} height={150} loading="lazy" className="b" />
            </div>
          </div>
          <div className="ql-cols3" data-stagger>
            {[
              { icon: <IcoFree />, t: "Checking is free", b: "No wallet and no token to paste a CA and a handle." },
              { icon: <IcoChain />, t: "Writes cost only gas", b: `Registering, announcing and revoking cost ${CHAIN.name} gas, paid by the project's wallet. There is no fee.` },
              { icon: <IcoLayers />, t: "Token features: Concept", b: "A verification widget and a CA check bot paid in the token are ideas. None of this exists yet, and nothing promises value." },
            ].map((u) => (
              <div key={u.t} className="grid content-start gap-3" data-reveal>
                <span className="ql-usp-ico">{u.icon}</span>
                <h3 className="ql-h3">{u.t}</h3>
                <p className="ql-usp-p">{u.b}</p>
              </div>
            ))}
          </div>
          <Link href="/token" className="ql-textlink mt-12 inline-block">
            The token page
          </Link>
        </div>
      </section>

      {/* 11 Plain facts row */}
      <section className="ql-light ql-facts">
        <div className="ql-wrap ql-facts-inner">
          <div className="grid max-w-[640px] gap-4" data-reveal>
            <h2 className="ql-h2">Nothing to take on trust</h2>
            <p className="ql-lead">Each of these can be read in the contract source and on the explorer once it is deployed.</p>
            <div className="ql-checkchips">
              {["No owner", "No admin key", "No fee", "Holds no funds", "Locks nothing"].map((c) => (
                <span key={c} className="ql-checkchip">
                  <span className="ql-checkchip-ico">
                    <Mark size={13} className="text-lime" />
                  </span>
                  {c}
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="#0b7a1a" strokeWidth="1.6" aria-hidden="true">
                    <circle cx="8" cy="8" r="6.5" />
                    <path d="M5.2 8.3l1.9 1.8L11 6.2" />
                  </svg>
                </span>
              ))}
            </div>
          </div>
          <img src="/brand/qlock-logo.webp" alt="" width={136} height={136} loading="lazy" className="ql-badge" aria-hidden="true" />
        </div>
        <div className="ql-divider" aria-hidden="true" />
      </section>

      {/* 12 Built with */}
      <section className="ql-light ql-builtwith">
        <div className="ql-wrap grid justify-items-center gap-8">
          <p className="ql-small !text-[#505454]">Built with</p>
          <div className="ql-wordmarks" data-stagger>
            {["Robinhood Chain", "Solidity", "viem", "noble post-quantum", "Next.js", "Blockscout"].map((w) => (
              <span key={w} className="ql-wordmark" data-reveal>
                {w}
              </span>
            ))}
          </div>
        </div>
        <div className="ql-divider" aria-hidden="true" />
      </section>

      {/* 13 CTA */}
      <section className="ql-cta">
        <div className="ql-fluid" aria-hidden="true" style={{ backgroundImage: "url(/art/fluid-b.webp)" }} />
        <div className="ql-wrap ql-cta-inner">
          <h2 className="ql-cta-h">Check a CA before you buy</h2>
          <Link href="/check" className="ql-btn ql-btn-lg ql-btn-glass">
            Check a CA
          </Link>
        </div>
      </section>
    </>
  );
}

function SlideArt({ img, round = false }: { img: string; round?: boolean }) {
  return (
    <div className="ql-slideart">
      <div className="ql-slideart-grid" />
      <img src={img} alt="" width={round ? 260 : 200} height={round ? 260 : 200} loading="lazy" decoding="async" className={round ? "round" : ""} />
    </div>
  );
}

function ScreenVerdict() {
  return (
    <div className="grid gap-3">
      <p className="ql-ex-label dark">Example layout, not a real result</p>
      <div className="flex items-center gap-2">
        <span className="ql-ok">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3.5 8.5l3 3L12.5 5" />
          </svg>
        </span>
        <b className="text-[17px]">Signed by @handle</b>
      </div>
      <div className="ql-mock-bar w-3/4" />
      <div className="ql-mock-row">announced on chain</div>
      <div className="ql-mock-row">valid X proof from @handle</div>
      <div className="ql-mock-row">SLH-DSA checked in your browser</div>
      <p className="text-[11px] leading-4 text-black/55">Not a safety rating.</p>
    </div>
  );
}

function ScreenRow({ t, a, b }: { t: string; a: string; b: string }) {
  return (
    <div className="grid gap-3">
      <p className="ql-ex-label dark">Example layout, not a real result</p>
      <b className="text-[17px]">{t}</b>
      <div className="ql-mock-bar w-2/3" />
      <div className="ql-mock-row">{a}</div>
      <div className="ql-mock-row">{b}</div>
    </div>
  );
}
