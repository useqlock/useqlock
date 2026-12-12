import Link from "next/link";
import { BRAND, CHAIN } from "@/config/brand";
import { registryLive } from "@/config/contracts";
import { AnnounceArt, CheckArt, PostArt, SlhArt } from "@/components/site/Art";
import { RegistryCounts } from "@/components/site/Live";
import { LOCKS_NOTHING, NOT_A_GUARANTEE, WHERE } from "@/lib/qlock/copy";
import { HOME_DESCRIPTION, HOME_TITLE, pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/", title: HOME_TITLE, description: HOME_DESCRIPTION });

/** The two tilted result cards of the hero: each labelled "Example layout, not a real result". No handle or address in them is real. */
function HeroCards() {
  return (
    <div className="ql-hero-stage" aria-hidden="true">
      <div className="ql-cacard a">
        <p className="ql-label !text-[rgb(244_246_239/0.5)]">Example layout, not a real result</p>
        <div className="mt-3 flex items-center gap-3">
          <svg className="ql-stamp ql-rise" width="44" height="44" viewBox="0 0 44 44">
            <circle className="ring" cx="22" cy="22" r="19" fill="none" stroke="#ccff00" strokeWidth="4" />
            <path d="M14 22.5l5.5 5.5L30.5 16" fill="none" stroke="#ccff00" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-[22px] font-extrabold leading-tight">Signed by @handle</p>
        </div>
        <span className="mt-3 block h-3 w-3/4 rounded bg-white/15" />
        <div className="mt-4 grid gap-1.5 text-[13px]">
          <span className="flex items-center gap-2"><span className="ql-dot" /> announced on chain</span>
          <span className="flex items-center gap-2"><span className="ql-dot" /> valid X proof from @handle</span>
          <span className="flex items-center gap-2"><span className="ql-dot" /> SLH-DSA checked in your browser</span>
        </div>
      </div>
      <div className="ql-cacard b">
        <p className="ql-label !text-[rgb(0_0_0/0.5)]">Example layout, not a real result</p>
        <p className="mt-3 text-[22px] font-extrabold leading-tight">Not signed by @handle</p>
        <span className="mt-3 block h-3 w-2/3 rounded bg-black/15" />
        <p className="mt-3 text-[13px] text-black/75">The addresses @handle did sign are listed under it.</p>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <section className="ql-hero">
        <div className="ql-wrap grid items-center gap-10 py-14 lg:grid-cols-[1fr_1.05fr] lg:py-20">
          <div className="grid max-w-[560px] gap-6">
            <h1 className="ql-h1 ql-rise">{BRAND.slogan}</h1>
            <p className="ql-lead ql-rise">{BRAND.tagline}</p>
            <p className="ql-rise text-[16px] leading-6 text-black/75" data-testid="what-it-is">
              <b>{LOCKS_NOTHING}</b> On {CHAIN.name}, a project binds a signer wallet to its X account with one public post, then announces each contract address that is really
              its own. Paste a CA and a handle to see whether that handle signed it.
            </p>
            <div className="ql-rise flex flex-wrap gap-3">
              <Link href="/check" className="ql-btn ql-btn-dark">
                Check a CA
              </Link>
              <Link href="/announce" className="ql-btn border-black bg-transparent text-black hover:!bg-black/10">
                Register your project
              </Link>
            </div>
          </div>
          <HeroCards />
        </div>
      </section>

      <section className="ql-wrap grid justify-items-center gap-3 py-20 text-center">
        <h2 className="ql-h2" data-reveal>
          Why check a CA here?
        </h2>
        <p className="ql-lead max-w-[62ch]" data-reveal>
          A tick, a bio and a pinned post can all be copied, and a pinned CA can be edited. An impostor account cannot post from the project&apos;s own account, so it cannot bind a key to it; only a takeover of the real account could add a new key, and the key&apos;s age shows that.
        </p>
      </section>

      <section className="ql-wrap grid items-center gap-10 pb-24 lg:grid-cols-[1fr_2fr]">
        <div className="grid gap-4" data-reveal>
          <h2 className="ql-h2">One post binds the key</h2>
          <p className="ql-body text-[17px] leading-7">
            The project connects a wallet and claims its X handle on chain. Then it posts one message from its official account with that wallet&apos;s address. Our server reads the post and
            shows the link, so you can open it yourself. Anyone may claim any handle; only a claim backed by a post from that account counts.
          </p>
          <Link href="/docs#proof-post" className="ql-link w-fit">
            What the post must contain
          </Link>
        </div>
        <div className="ql-frame moss" data-reveal>
          <PostArt />
          <span className="ql-pill" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>
      </section>

      <section className="ql-band py-20" id="where">
        <div className="ql-wrap grid gap-10">
          <div className="grid justify-items-center gap-3 text-center">
            <h2 className="ql-h2" data-reveal>
              Where each check happens
            </h2>
            <p className="ql-lead max-w-[60ch]" data-reveal>
              Three places, said plainly. None of them rates the token.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {[
              { t: "On chain", b: WHERE.evm },
              { t: "On our server", b: WHERE.server },
              { t: "In your browser", b: WHERE.browser },
              { t: "What it does not prove", b: NOT_A_GUARANTEE },
            ].map((c, i) => (
              <div key={c.t} className="ql-card grid content-start gap-3 p-7 text-center" data-reveal style={{ ["--i" as string]: i }}>
                <h3 className="ql-h3">{c.t}</h3>
                <p className="ql-small text-[15px] leading-6">{c.b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ql-wrap grid items-center gap-10 py-24 lg:grid-cols-[2fr_1fr]">
        <div className="ql-frame sage order-2 lg:order-1" data-reveal>
          <AnnounceArt />
          <span className="ql-pill" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>
        <div className="order-1 grid gap-4 lg:order-2" data-reveal>
          <h2 className="ql-h2">Announce once. Revoke any time.</h2>
          <p className="ql-body text-[17px] leading-7">
            Each real contract address costs the project one transaction. If a CA changes, the signer revokes the old one in another; the history stays on chain. Buyers paste a CA and a handle
            and get &ldquo;signed by @handle&rdquo; or &ldquo;not signed&rdquo;, next to the addresses the handle did sign.
          </p>
        </div>
      </section>

      <section className="ql-wrap grid items-center gap-10 pb-24 lg:grid-cols-[1fr_2fr]">
        <div className="grid gap-4" data-reveal>
          <h2 className="ql-h2">An optional hash-based signature</h2>
          <p className="ql-body text-[17px] leading-7">
            A signer can add an SLH-DSA signature (NIST FIPS 205) to an announcement, made in its own browser. The contract keeps the key and the signature&apos;s hash; your browser checks the
            signature itself. It is an extra hash-based signature you can check in your browser; it does not make {CHAIN.name} post-quantum.
          </p>
          <Link href="/docs#slh-dsa" className="ql-link w-fit">
            How the signature is checked
          </Link>
        </div>
        <div className="ql-frame ink" data-reveal>
          <SlhArt />
          <span className="ql-pill" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>
      </section>

      <section className="ql-band py-20">
        <div className="ql-wrap grid gap-8">
          <div className="grid gap-2">
            <h2 className="ql-h2" data-reveal>
              The registry, read now
            </h2>
            <p className="ql-body" data-reveal>
              {registryLive() ? "Counters read from QlockRegistry when this page loads." : "Counters will be read from QlockRegistry once it is deployed."}
            </p>
          </div>
          <RegistryCounts />
        </div>
      </section>

      <section className="ql-wrap grid items-center gap-10 py-24 lg:grid-cols-[1fr_1fr]">
        <div className="ql-frame bg-lime" data-reveal>
          <CheckArt />
        </div>
        <div className="grid gap-4" data-reveal>
          <h2 className="ql-h2">Free for every buyer</h2>
          <p className="ql-body text-[17px] leading-7">
            Checking a CA needs no wallet and no token. Projects pay only {CHAIN.name} gas to register and announce. There is no fee, no owner and no admin key in the contract.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/check" className="ql-btn">
              Check a CA
            </Link>
            <Link href="/announce" className="ql-btn ql-btn-outline">
              Register your project
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
