import { BRAND, CHAIN, TOKEN, buyUrl } from "@/config/brand";
import { CaPill } from "@/components/site/CaPill";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ path: "/token", title: `${BRAND.symbol}, the QLOCK token`, description: `${BRAND.symbol}, the QLOCK token on ${CHAIN.name}. Checking, registering and announcing never need it. Token features are a Concept.` });

export default function TokenPage() {
  return (
    <div className="ql-wrap grid max-w-[860px] gap-10 pb-24 pt-14">
      <div className="grid gap-3">
        <h1 className="ql-h1 ql-rise">{BRAND.symbol}, the QLOCK token</h1>
        <p className="ql-lead ql-rise">
          The {BRAND.symbol} token on {CHAIN.name}. {TOKEN.isLive ? "Its contract address is below; it is the only one." : "It has not launched; the contract address is TBA."} QLOCK itself never needs it:
          checking is free, and registering or announcing costs only gas.
        </p>
      </div>
      <div className="max-w-[560px]">
        <CaPill testid="ca-pill-token" />
      </div>
      <p className="ql-body">
        {TOKEN.isLive ? (
          <a className="ql-link" href={buyUrl()} target="_blank" rel="noreferrer">
            Open the token on its launchpad
          </a>
        ) : (
          "At launch: the launchpad is TBA. Any address posted before this page shows one is not ours."
        )}
      </p>
      <section className="ql-panel grid gap-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="ql-h3">Token features</h2>
          <span className="ql-chip warn">Concept</span>
        </div>
        <ul className="ql-body grid list-disc gap-1.5 pl-5">
          <li>A verification widget a project can put on its own site, paid in {BRAND.symbol}.</li>
          <li>A Telegram CA check bot paid in {BRAND.symbol} (see the roadmap, Stage 2).</li>
        </ul>
        <p className="ql-small">None of this exists yet. There is no promise of value, price or return. Registering, announcing and checking stay free.</p>
      </section>
    </div>
  );
}
