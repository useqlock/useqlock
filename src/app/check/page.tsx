import { CheckRunner } from "@/components/check/CheckRunner";
import { CHAIN } from "@/config/brand";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/check",
  title: "Check a CA | QLOCK",
  description: `Paste a contract address and an X handle. QLOCK reads the handle's claims and announcements from ${CHAIN.name}, checks each claim's X post on its server, and verifies any SLH-DSA signature in your browser.`,
});

export default async function CheckPage({ searchParams }: { searchParams: Promise<{ ca?: string; handle?: string }> }) {
  const q = await searchParams;
  const ca = typeof q.ca === "string" ? q.ca.slice(0, 64) : "";
  const handle = typeof q.handle === "string" ? q.handle.slice(0, 20) : "";
  return (
    <div className="ql-wrap grid gap-8 pb-24 pt-14">
      <div className="grid max-w-[760px] gap-3">
        <h1 className="ql-h1 ql-rise">Check a CA</h1>
        <p className="ql-lead ql-rise">
          Paste the contract address you were given and the X handle of the project it should belong to. No wallet needed.
        </p>
      </div>
      <CheckRunner initialCa={ca} initialHandle={handle} />
    </div>
  );
}
