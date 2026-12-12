import Link from "next/link";
import { notFound } from "next/navigation";
import { shortAddress } from "@/config/brand";
import { registryLive } from "@/config/contracts";
import { ProofBadge } from "@/components/check/ProofBadge";
import { readHandle } from "@/lib/server/registry";
import { age, utc } from "@/lib/format";
import { normalizeHandle } from "@/lib/qlock/message";
import { NOT_A_GUARANTEE } from "@/lib/qlock/copy";
import { pageMeta } from "@/lib/seo";
import { unixNow } from "@/lib/time";

export const dynamic = "force-dynamic";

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
      <div className="ql-wrap grid gap-4 pb-24 pt-14">
        <h1 className="ql-h2">@{h}</h1>
        <p className="ql-body">QlockRegistry is not deployed yet, so nobody has claimed any handle.</p>
      </div>
    );
  const data = await readHandle(h).catch(() => null);
  const now = unixNow();
  return (
    <div className="ql-wrap grid gap-8 pb-24 pt-14">
      <div className="grid gap-3">
        <p className="ql-label">X handle</p>
        <h1 className="ql-h1">@{h}</h1>
        <p className="ql-lead max-w-[70ch]">
          Every signer that claimed this handle, oldest first. Claiming reserves nothing: anyone can claim any handle, so a claim counts only when the X post it names was written by @{h} and
          contains the signer&apos;s address.
        </p>
      </div>
      {!data ? <p className="ql-alert">The chain could not be read just now. Reload in a moment.</p> : null}
      {data && data.rows.length === 0 ? <p className="ql-body" data-testid="handle-empty">Nobody has claimed @{h} on QLOCK.</p> : null}
      {data && data.rows.length ? (
        <div className="ql-panel overflow-x-auto">
          <table className="ql-table" data-testid="handle-claims">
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
              {data.rows.map((r) => (
                <tr key={r.id}>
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
                  <td>{r.retiredAt ? <span className="ql-small">not counted</span> : <ProofBadge id={r.id} showText />}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
  );
}
