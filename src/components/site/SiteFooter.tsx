import Link from "next/link";
import { BRAND, CHAIN, hasGithub } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { CaPill } from "@/components/site/CaPill";

const COLS: { title: string; links: [string, string][] }[] = [
  { title: "Check", links: [["/check", "Check a CA"], ["/signers", "Signers and announcements"], ["/docs#where", "Where each check runs"]] },
  { title: "Projects", links: [["/announce", "Register and announce"], ["/docs#proof-post", "The X proof post"], ["/docs#slh-dsa", "Optional SLH-DSA layer"]] },
  { title: "Proof", links: [["/evidence", "Evidence"], ["/api/proof", "/api/proof"], ["/api/health", "/api/health"], ["/llms.txt", "llms.txt"]] },
  { title: "Project", links: [["/token", `${BRAND.symbol} token`], ["/roadmap", "Roadmap"]] },
];

/* Dark footer: the honest one-liners left, four link columns right (the reference's footer shape). */
export function SiteFooter() {
  return (
    <footer className="ql-footer mt-0">
      <div className="ql-wrap grid gap-10 py-14 lg:grid-cols-[1.3fr_2fr]">
        <div className="grid content-start gap-3">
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
          <div className="mt-2 max-w-[420px]">
            <CaPill testid="ca-pill-footer" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {COLS.map((c) => (
            <div key={c.title} className="grid content-start gap-1.5">
              <h3>{c.title}</h3>
              {c.links.map(([href, label]) =>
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
              {c.title === "Project" && BRAND.hasX ? (
                <a href={BRAND.x} target="_blank" rel="noreferrer">
                  X {BRAND.xHandle}
                </a>
              ) : null}
              {c.title === "Project" && hasGithub ? (
                <a href={BRAND.github} target="_blank" rel="noreferrer">
                  Source on GitHub
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
