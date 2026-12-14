import Link from "next/link";
import { BRAND, CHAIN, hasGithub } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { CaPill } from "@/components/site/CaPill";
import { Wordmark } from "@/components/site/Mark";

type Col = { title: string; groups: { sub?: string; links: [string, string][] }[] };

const COLS: Col[] = [
  {
    title: "Product",
    groups: [
      { sub: "For buyers", links: [["/check", "Check a CA"], ["/signers", "Signers and announcements"]] },
      { sub: "For projects", links: [["/announce", "Register and announce"], ["/docs#proof-post", "The X proof post"], ["/docs#slh-dsa", "Optional SLH-DSA layer"]] },
    ],
  },
  { title: "Docs", groups: [{ links: [["/docs", "How it works"], ["/docs#where", "Where each check runs"], ["/docs#keys", "Keys and history"], ["/roadmap", "Roadmap"]] }] },
  { title: "Proof", groups: [{ links: [["/evidence", "Evidence"], ["/api/proof", "/api/proof"], ["/api/health", "/api/health"], ["/llms.txt", "llms.txt"]] }] },
  { title: "Token", groups: [{ links: [["/token", `${BRAND.symbol} token`]] }] },
];

/* Dark footer in the reference's shape: large wordmark, a product column with small uppercase sub-headings, three more link
   columns, then a hairline and the bottom row. */
export function SiteFooter() {
  return (
    <footer className="ql-footer">
      <div className="ql-footer-glow" aria-hidden="true" />
      <div className="ql-wrap relative">
        <Link href="/" aria-label="QLOCK home" className="inline-block">
          <Wordmark />
        </Link>
        <div className="ql-footer-cols">
          {COLS.map((c) => (
            <div key={c.title} className="grid content-start gap-3">
              <h3>{c.title}</h3>
              {c.groups.map((g, gi) => (
                <div key={gi} className="grid content-start gap-2">
                  {g.sub ? <p className="ql-footer-sub">{g.sub}</p> : null}
                  {g.links.map(([href, label]) =>
                    // API routes and llms.txt are not pages: a plain link, so Next does not prefetch them as pages.
                    href.startsWith("/api/") || href === "/llms.txt" ? (
                      <a key={href} href={href}>
                        {label}
                      </a>
                    ) : (
                      <Link key={href} href={href}>
                        {label}
                      </Link>
                    ),
                  )}
                </div>
              ))}
              {c.title === "Token" && BRAND.hasX ? (
                <a href={BRAND.x} target="_blank" rel="noreferrer">
                  X {BRAND.xHandle}
                </a>
              ) : null}
              {c.title === "Token" && hasGithub ? (
                <a href={BRAND.github} target="_blank" rel="noreferrer">
                  Source on GitHub
                </a>
              ) : null}
            </div>
          ))}
          <div className="ql-footer-about grid content-start gap-3">
            <p>
              {BRAND.name} on {CHAIN.name} (chain id {CHAIN.id}). A public record of contract addresses announced by signers bound to X accounts.
            </p>
            <p>It locks nothing and holds no funds. A signed contract address is not a safety rating.</p>
            <p>
              Registry:{" "}
              {registryLive() ? (
                <a className="ql-mono ql-break" href={`${CHAIN.explorer}/address/${CONTRACTS.registry}?tab=logs`} target="_blank" rel="noreferrer">
                  {CONTRACTS.registry}
                </a>
              ) : (
                <span>not deployed yet</span>
              )}
            </p>
            <div className="max-w-[420px]">
              <CaPill testid="ca-pill-footer" />
            </div>
          </div>
        </div>
        <div className="ql-footer-bottom">
          <p>
            {BRAND.name} on {CHAIN.name}
          </p>
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            <a href="/llms.txt">View as text (llms.txt)</a>
            <Link href="/docs">Docs</Link>
            <Link href="/roadmap">Roadmap</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
