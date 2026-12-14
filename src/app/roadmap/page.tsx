import { PageHero } from "@/components/site/PageHero";
import { pageMeta } from "@/lib/seo";
import { registryLive } from "@/config/contracts";

export const metadata = pageMeta({ path: "/roadmap", title: "Roadmap | QLOCK", description: "What QLOCK has built and what is planned. Planned means planned." });

export default function Roadmap() {
  return (
    <>
      <PageHero eyebrow="Built and planned" title="Roadmap" lead="Built means it runs from this repository today. Planned means planned: nothing below the line exists yet." />
      <div className="ql-wrap grid gap-10 pb-24 pt-12 [&>*]:max-w-[860px]">
      <section className="ql-panel grid gap-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="ql-h3">Stage 1</h2>
          <span className="ql-chip good">built</span>
          <span className="ql-chip">{registryLive() ? "contract on chain" : "contract not deployed yet"}</span>
        </div>
        <ul className="ql-body grid list-disc gap-1.5 pl-5">
          <li>QlockRegistry: handle claims, X proof post ids, announcements, revokes, retire, optional SLH-DSA key and signature hash.</li>
          <li>Check a CA against a handle: EVM reads in the browser, X proof on the server, SLH-DSA verification in the browser.</li>
          <li>Signer and handle pages with every claim, its age and the key history.</li>
          <li>Register and announce from your own wallet, with a dry run of every call; SLH-DSA keys made and kept in the browser.</li>
        </ul>
        <p className="ql-small">Done when: at least 4 team projects are registered with an X proof, 10 announcements, 1 revoke, and 1 signer from outside the team. Progress shows on /evidence and /signers.</p>
      </section>
      <section className="ql-panel grid gap-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="ql-h3">Stage 2</h2>
          <span className="ql-chip warn">planned</span>
        </div>
        <ul className="ql-body grid list-disc gap-1.5 pl-5">
          <li>A CA check bot for Telegram and X groups that reads the same registry and answers &ldquo;signed by @handle&rdquo; or &ldquo;not signed&rdquo; with the same honest line.</li>
        </ul>
      </section>
    </div>
    </>
  );
}
