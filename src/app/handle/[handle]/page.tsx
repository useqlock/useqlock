import { PageHero } from "@/components/site/PageHero";
import Link from "next/link";
import { notFound } from "next/navigation";
import { shortAddress } from "@/config/brand";
import { registryLive } from "@/config/contracts";
import { ProofView } from "@/components/check/ProofView";
import { readHandle, type Registration } from "@/lib/server/registry";
import { checkProof, type XProof } from "@/lib/server/xproof";
import { groupClaims, unprovenLabel, type ClaimGroup } from "@/lib/qlock/claims";
import { normalizeHandle, postUrl } from "@/lib/qlock/message";
import { age, utc } from "@/lib/format";
import { NOT_A_GUARANTEE } from "@/lib/qlock/copy";
import { pageMeta } from "@/lib/seo";
import { unixNow } from "@/lib/time";

export const dynamic = "force-dynamic";

const MAX_READ = 40;

/** A proof read that threw (it should not: checkProof catches its own network errors) reads as "X not reachable". */
const unreadable = (h: string, postId: bigint): XProof => ({
  status: "unreachable",
  postUrl: postUrl(h, postId),
  author: null,
  accountId: null,
  createdAt: null,
  edited: false,
  text: null,
  sources: [],
  mirror: null,
  checkedAt: unixNow(),
});

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const h = normalizeHandle(decodeURIComponent(handle)) ?? "unknown";
  return pageMeta({ path: `/handle/${h}`, title: `@${h} on QLOCK`, description: `Every signer that claimed @${h} on QLOCK, which claims are proven by a post from the account, and the key history.`, noindex: true });
}

export default async function HandlePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const h = normalizeHandle(decodeURIComponent(handle));
  if (!h) notFound();
  if (!registryLive())
    return (
      <>
        <PageHero eyebrow="X handle" title={<>@{h}</>} lead="QlockRegistry is not deployed yet, so nobody has claimed any handle." />
        <div className="ql-wrap grid gap-4 pb-24 pt-12">
          <Link href={`/check?handle=${h}`} className="ql-btn w-fit">
            Check a CA against @{h}
          </Link>
        </div>
      </>
    );
  const data = await readHandle(h).catch(() => null);
  const now = unixNow();
  // X proofs are read on this server (cached 10 min) so the list can put proven claims first (QL-2). Claims that name no post
  // cost no request; posts are read for at most MAX_READ active claims, newest first, the rest say they were not read.
  const active = data ? data.rows.filter((r) => !r.retiredAt) : [];
  const toRead = new Set(active.filter((r) => r.proofPostId !== 0n).sort((a, b) => b.id - a.id).slice(0, MAX_READ).map((r) => r.id));
  const proofs = new Map<number, XProof>();
  await Promise.all(
    active
      .filter((r) => r.proofPostId === 0n || toRead.has(r.id))
      .map(async (r) => proofs.set(r.id, await checkProof(h, r.signer, r.proofPostId).catch(() => unreadable(h, r.proofPostId))))
  );
  const groups = data ? groupClaims(data.rows, (r) => proofs.get(r.id)?.status) : null;
  const table = (rows: Registration[], group: ClaimGroup) => (
    <div className="ql-panel overflow-x-auto">
      <table className="ql-table" data-testid={`claims-${group}`}>
        <thead>
          <tr>
            <th>Claim</th>
            <th>Signer</th>
            <th>Claimed</th>
            <th>State</th>
            <th>X proof (checked on our server)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const p = proofs.get(r.id);
            return (
              <tr key={r.id} data-claim={r.id}>
                <td className="ql-mono">#{r.id}</td>
                <td>
                  <Link className="ql-link ql-mono" href={`/signer/${r.signer}`}>
                    {shortAddress(r.signer)}
                  </Link>
                </td>
                <td className="whitespace-nowrap">
                  {utc(r.registeredAt)}
                  <br />
                  <span className="ql-small">{age(now - r.registeredAt)} ago</span>
                </td>
                <td>{r.retiredAt ? <span className="ql-chip">retired {utc(r.retiredAt)}</span> : <span className="ql-chip good">active</span>}</td>
                <td>
                  {r.retiredAt ? (
                    <span className="ql-small">not counted</span>
                  ) : p ? (
                    <ProofView id={r.id} p={p} showText />
                  ) : (
                    <span className="ql-small">X not read for this claim: only the {MAX_READ} newest claims that name a post are read on this page. Not counted.</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
    <PageHero
      eyebrow="X handle"
      title={<>@{h}</>}
      lead={
        <>
          Every signer that claimed this handle: claims with a valid X proof first, then the rest. Claiming reserves nothing: anyone can claim any handle, so a claim counts only when the X post it
          names was written by @{h} and contains the signer&apos;s address.
        </>
      }
    />
    <div className="ql-wrap grid gap-8 pb-24 pt-12">
      {!data ? <p className="ql-alert">The chain could not be read just now. Reload in a moment.</p> : null}
      {data && data.rows.length === 0 ? <p className="ql-body" data-testid="handle-empty">Nobody has claimed @{h} on QLOCK.</p> : null}
      {groups && data && data.rows.length ? (
        <div className="grid gap-8" data-testid="handle-claims">
          <section className="grid gap-3" data-testid="group-proven">
            <h2 className="ql-h3">Proven by a post from @{h}</h2>
            {groups.proven.length ? table(groups.proven, "proven") : <p className="ql-body">No active claim of @{h} has a valid X proof right now.</p>}
          </section>
          {groups.unproven.length ? (
            <section className="grid gap-3" data-testid="group-unproven">
              <p className="ql-alert font-semibold" data-testid="unproven-label">
                {unprovenLabel(h, groups.unproven.length)}
              </p>
              {table(groups.unproven, "unproven")}
            </section>
          ) : null}
          {groups.unreachable.length ? (
            <section className="grid gap-3" data-testid="group-unreachable">
              <p className="ql-note">X could not be read for {groups.unreachable.length === 1 ? "this claim" : "these claims"} just now. Not counted until it can be read: open the post yourself.</p>
              {table(groups.unreachable, "unreachable")}
            </section>
          ) : null}
          {groups.retired.length ? (
            <section className="grid gap-3" data-testid="group-retired">
              <h2 className="ql-h3">Retired by their signer (not counted)</h2>
              {table(groups.retired, "retired")}
            </section>
          ) : null}
        </div>
      ) : null}
      <p className="ql-note">
        If more than one active claim is proven, the account posted more than one signer address. That is normal after a key change, and it is also what an account takeover looks like:
        compare the dates. {NOT_A_GUARANTEE}
      </p>
      <Link href={`/check?handle=${h}`} className="ql-btn w-fit">
        Check a CA against @{h}
      </Link>
    </div>
    </>
  );
}
