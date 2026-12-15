import { PageHero } from "@/components/site/PageHero";
import Link from "next/link";
import { explorerAddress, explorerTx, shortAddress } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { readIndex, type IndexEvent } from "@/lib/server/registry";
import { pageMeta } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ path: "/signers", title: "Signers and announcements | QLOCK", description: "Every handle claim, announcement and revoke on QlockRegistry, newest first, read from its event log on Robinhood Chain." });

function line(e: IndexEvent, handles: Record<string, string>) {
  switch (e.kind) {
    case "Registered":
      return (
        <>
          <Link className="ql-link ql-mono" href={`/signer/${e.signer}`}>{shortAddress(e.signer)}</Link> claimed <Link className="ql-link" href={`/handle/${e.handle}`}>@{e.handle}</Link> (claim #{e.id})
        </>
      );
    case "ProofPostSet":
      return (
        <>
          <Link className="ql-link ql-mono" href={`/signer/${e.signer}`}>{shortAddress(e.signer)}</Link> named a proof post for claim #{e.id}
        </>
      );
    case "Retired":
      return (
        <>
          <Link className="ql-link ql-mono" href={`/signer/${e.signer}`}>{shortAddress(e.signer)}</Link> retired claim #{e.id}
        </>
      );
    case "SlhKeySet":
      return (
        <>
          <Link className="ql-link ql-mono" href={`/signer/${e.signer}`}>{shortAddress(e.signer)}</Link> set an SLH-DSA key
        </>
      );
    case "Announced":
      return (
        <>
          <Link className="ql-link ql-mono" href={`/signer/${e.signer}`}>{shortAddress(e.signer)}</Link> announced{" "}
          <a className="ql-link ql-mono" href={explorerAddress(e.token)} target="_blank" rel="noreferrer">{shortAddress(e.token)}</a> (v{e.version}
          {e.slh ? ", with SLH-DSA" : ""})
        </>
      );
    case "Revoked":
      return (
        <>
          <Link className="ql-link ql-mono" href={`/signer/${e.signer}`}>{shortAddress(e.signer)}</Link> revoked{" "}
          <a className="ql-link ql-mono" href={explorerAddress(e.token)} target="_blank" rel="noreferrer">{shortAddress(e.token)}</a> (v{e.version})
        </>
      );
  }
  void handles;
}

export default async function SignersPage() {
  const idx = registryLive() ? await readIndex({ fresh: true }).catch(() => null) : null;
  const handles = idx ? Object.values(idx.handles).sort() : [];
  return (
    <>
      <PageHero eyebrow="Registry event log" title="Signers and announcements" lead="Every event of QlockRegistry, newest first, read from its log on chain when this page loads. A claim listed here is not proven until its X post is checked." />
      <div className="ql-wrap grid gap-8 pb-24 pt-12">
      {!registryLive() ? (
        <div className="ql-panel p-6" data-testid="signers-off">
          <p className="font-semibold">Not deployed yet.</p>
          <p className="ql-body mt-2">QlockRegistry is written and tested but not on chain, so there is no claim, announcement or revoke to list. Nothing is shown before it exists.</p>
        </div>
      ) : !idx ? (
        <p className="ql-alert">The event log could not be read just now. Reload in a moment.</p>
      ) : (
        <>
          {idx.gaps.length ? <p className="ql-note">Some block ranges could not be read this time ({idx.gaps.map(([a, b]) => `${a}–${b}`).join(", ")}); events there are missing below.</p> : null}
          {handles.length ? (
            <section className="grid gap-3">
              <h2 className="ql-h3">Claimed handles</h2>
              <div className="flex flex-wrap gap-2">
                {handles.map((h) => (
                  <Link key={h} href={`/handle/${h}`} className="ql-chip hover:border-lime hover:text-ink">
                    @{h}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
          <section className="grid gap-3">
            <h2 className="ql-h3">Event log</h2>
            {idx.events.length === 0 ? <p className="ql-body" data-testid="signers-empty">No claims yet: QlockRegistry is on chain, and no signer has claimed a handle or announced a contract address so far.</p> : null}
            <ol className="ql-panel divide-y divide-line" data-testid="event-log">
              {idx.events.slice(0, 200).map((e) => (
                <li key={e.tx + e.logIndex} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[15px]">
                  <span>{line(e, idx.handles)}</span>
                  <a className="ql-small ql-link" href={explorerTx(e.tx)} target="_blank" rel="noreferrer">
                    block {e.block.toLocaleString("en-US")}
                  </a>
                </li>
              ))}
            </ol>
            <p className="ql-small">
              Source: logs of{" "}
              <a className="ql-link ql-mono" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">
                {CONTRACTS.registry}
              </a>{" "}
              from block {idx.fromBlock.toLocaleString("en-US")} to {idx.head.toLocaleString("en-US")}.
            </p>
          </section>
        </>
      )}
    </div>
    </>
  );
}
