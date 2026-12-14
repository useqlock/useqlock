import { PageHero } from "@/components/site/PageHero";
import Link from "next/link";
import { notFound } from "next/navigation";
import { explorerAddress, explorerTx, isAddress, shortAddress } from "@/config/brand";
import { registryLive } from "@/config/contracts";
import { ProofBadge } from "@/components/check/ProofBadge";
import { SlhVerify } from "@/components/check/SlhVerify";
import { readIndex, readSigner, readTokenMeta } from "@/lib/server/registry";
import { age, utc } from "@/lib/format";
import { NOT_A_GUARANTEE } from "@/lib/qlock/copy";
import { pageMeta } from "@/lib/seo";
import { unixNow } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  return pageMeta({ path: `/signer/${address.toLowerCase()}`, title: `Signer ${shortAddress(address)} | QLOCK`, description: "Handle claims, SLH-DSA key and announced contract addresses of one QLOCK signer, read from Robinhood Chain.", noindex: true });
}

export default async function SignerPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!isAddress(address)) notFound();
  const a = address.toLowerCase();
  if (!registryLive())
    return (
      <>
        <PageHero eyebrow="Signer" title={a} mono lead="QlockRegistry is not deployed yet, so no signer has any record." />
        <div className="ql-wrap grid gap-4 pb-24 pt-12">
          <div className="ql-panel grid gap-2 p-6" data-testid="signer-off">
            <p className="ql-label">Not deployed yet</p>
            <p className="ql-body">Once QlockRegistry is on chain, this page lists the signer&apos;s handle claims, its SLH-DSA key and every contract address it announced, read from the chain.</p>
          </div>
        </div>
      </>
    );
  let data: Awaited<ReturnType<typeof readSigner>> | null = null;
  let failed = false;
  try {
    data = await readSigner(a);
  } catch {
    failed = true;
  }
  let idx = await readIndex().catch(() => null);
  if (data && data.registrations.some((r) => !idx?.handles[r.handleHash])) idx = await readIndex({ fresh: true }).catch(() => idx);
  const metas = data ? await Promise.all(data.tokens.map((t) => readTokenMeta(t.token).catch(() => null))) : [];
  const keyEvents = (idx?.events ?? []).filter((e) => e.kind === "SlhKeySet" && e.signer === a);
  const now = unixNow();
  return (
    <>
    <PageHero
      eyebrow="Signer"
      title={a}
      mono
      lead={
        <a className="ql-link text-[16px]" href={explorerAddress(a)} target="_blank" rel="noreferrer">
          Open on the explorer
        </a>
      }
    />
    <div className="ql-wrap grid gap-10 pb-24 pt-12">
      {failed || !data ? (
        <p className="ql-alert">The chain could not be read just now. Reload in a moment.</p>
      ) : (
        <>
          <section className="grid gap-3">
            <p className="ql-label">01</p>
            <h2 className="ql-h3">Handle claims</h2>
            {data.registrations.length === 0 ? <p className="ql-body">This address has never claimed a handle, so its announcements count for no one.</p> : null}
            <div className="grid gap-3">
              {data.registrations.map((r) => {
                const handle = idx?.handles[r.handleHash];
                return (
                  <div key={r.id} className="ql-card flex flex-wrap items-center gap-4 p-4" data-testid="signer-claim">
                    <span className="ql-mono text-faint">#{r.id}</span>
                    {handle ? (
                      <Link className="ql-link text-[18px] font-bold" href={`/handle/${handle}`}>
                        @{handle}
                      </Link>
                    ) : (
                      <span className="ql-mono">{shortAddress(r.handleHash, 10, 6)}</span>
                    )}
                    <span className="ql-small">claimed {utc(r.registeredAt)} ({age(now - r.registeredAt)} ago)</span>
                    {r.retiredAt ? <span className="ql-chip">retired {utc(r.retiredAt)}</span> : <ProofBadge id={r.id} />}
                  </div>
                );
              })}
            </div>
          </section>
          <section className="ql-panel grid gap-3 p-6">
            <p className="ql-label">02</p>
            <h2 className="ql-h3">SLH-DSA key</h2>
            {data.slh.setAt ? (
              <p className="ql-body">
                <span className="ql-mono ql-break text-ink">{data.slh.key}</span> (SLH-DSA-SHA2-128s public key, set {utc(data.slh.setAt)}).
              </p>
            ) : (
              <p className="ql-body">No SLH-DSA key on record. Announcements from this signer carry no SLH-DSA signature.</p>
            )}
            {keyEvents.length > 1 ? (
              <ul className="ql-small grid gap-1">
                {keyEvents.map((e) => (
                  <li key={e.tx + e.logIndex}>
                    Block {e.block.toLocaleString("en-US")}: key {e.kind === "SlhKeySet" && e.publicKey !== `0x${"0".repeat(64)}` ? shortAddress(e.publicKey, 10, 6) : "removed"} (
                    <a className="ql-link" href={explorerTx(e.tx)} target="_blank" rel="noreferrer">
                      tx
                    </a>
                    )
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          <section className="grid gap-3">
            <p className="ql-label">03</p>
            <h2 className="ql-h3">Announced contract addresses</h2>
            {data.tokens.length === 0 ? <p className="ql-body">None yet.</p> : null}
            {data.tokens.length ? (
              <div className="ql-panel overflow-x-auto">
                <table className="ql-table" data-testid="signer-tokens">
                  <thead>
                    <tr>
                      <th>Contract</th>
                      <th>Symbol (from the contract)</th>
                      <th>State</th>
                      <th>Since</th>
                      <th>SLH-DSA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.tokens.map((t, i) => (
                      <tr key={t.token}>
                        <td className="ql-mono ql-break">
                          <a className="ql-link" href={explorerAddress(t.token)} target="_blank" rel="noreferrer">
                            {t.token}
                          </a>
                        </td>
                        <td>{metas[i]?.symbol ?? "—"}</td>
                        <td>{t.active ? <span className="ql-chip good">announced v{t.version}</span> : <span className="ql-chip">revoked (v{t.version})</span>}</td>
                        <td className="whitespace-nowrap">{utc(t.announcedAt)}</td>
                        <td>{t.slhSignatureHash !== `0x${"0".repeat(64)}` ? (t.active ? <SlhVerify signer={a} token={t.token} /> : "signature on chain (revoked)") : "none"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
          <p className="ql-note">{NOT_A_GUARANTEE}</p>
        </>
      )}
    </div>
    </>
  );
}
