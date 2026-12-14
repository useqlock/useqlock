import { PageHero } from "@/components/site/PageHero";
import { CHAIN, explorerAddress, explorerTx, shortAddress } from "@/config/brand";
import { CONTRACTS, DEPLOYED, EVIDENCE_TXS, TEAM_SIGNERS, registryLive } from "@/config/contracts";
import { readIndex } from "@/lib/server/registry";
import { rpcBatch } from "@/lib/feeds/rpc";
import { pageMeta } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ path: "/evidence", title: "Evidence | QLOCK", description: "Transactions the QLOCK team sent to QlockRegistry on Robinhood Chain, with gas read from each receipt." });

type Rc = { status: string; gasUsed: string; effectiveGasPrice: string; blockNumber: string } | null;

export default async function Evidence() {
  const txs = [...(DEPLOYED.deployTx ? [{ hash: DEPLOYED.deployTx, what: "Deploy QlockRegistry" }] : []), ...EVIDENCE_TXS];
  const idx = registryLive() ? await readIndex().catch(() => null) : null;
  const team = new Set(TEAM_SIGNERS.map((a) => a.toLowerCase()));
  const signers = idx ? [...new Set(idx.events.filter((e) => e.kind === "Registered").map((e) => e.signer))] : [];
  const outside = signers.filter((a) => !team.has(a)).length;
  const receipts: Rc[] = txs.length ? await rpcBatch<Rc>(txs.map((t) => ({ method: "eth_getTransactionReceipt", params: [t.hash] }))).catch(() => txs.map(() => null)) : [];
  return (
    <>
      <PageHero eyebrow="Proof · read from receipts" title="Evidence" lead={<>The team&apos;s own transactions on {CHAIN.name}. Each line links to the explorer; gas is read from the receipt when this page loads, never typed in.</>} />
      <div className="ql-wrap grid gap-8 pb-24 pt-12 [&>*]:max-w-[1000px]">
      {registryLive() ? (
        <p className="text-[15px]">
          QlockRegistry:{" "}
          <a className="ql-link ql-mono ql-break" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">
            {CONTRACTS.registry}
          </a>
        </p>
      ) : null}
      {registryLive() ? (
        <p className="ql-body" data-testid="outside-signers">
          {idx
            ? `Signers so far: ${signers.length}, of which ${outside} ${outside === 1 ? "is" : "are"} outside the team (team wallets listed in the source: ${TEAM_SIGNERS.length}).`
            : "Signer counts could not be read from the event log just now."}
        </p>
      ) : null}
      {txs.length === 0 ? (
        <div className="ql-panel p-6" data-testid="evidence-empty">
          <p className="font-semibold">Nothing here yet.</p>
          <p className="ql-body mt-2">
            QlockRegistry is not deployed, so no gas has been measured on {CHAIN.name}. The deploy, the team&apos;s handle claims, announcements (with and without SLH-DSA) and a revoke are listed
            here once they exist, with gas from their receipts.
          </p>
        </div>
      ) : (
        <div className="ql-panel overflow-x-auto">
          <table className="ql-table">
            <thead>
              <tr>
                <th>What</th>
                <th>Transaction</th>
                <th>Status</th>
                <th>Gas used</th>
              </tr>
            </thead>
            <tbody>
              {txs.map((t, i) => {
                const r = receipts[i];
                return (
                  <tr key={t.hash}>
                    <td>{t.what}</td>
                    <td>
                      <a className="ql-link ql-mono" href={explorerTx(t.hash)} target="_blank" rel="noreferrer">
                        {shortAddress(t.hash, 10, 6)}
                      </a>
                    </td>
                    <td>{r ? (r.status === "0x1" ? "succeeded" : "reverted") : "not read"}</td>
                    <td className="ql-mono">{r ? Number(BigInt(r.gasUsed)).toLocaleString("en-US") : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
    </>
  );
}
