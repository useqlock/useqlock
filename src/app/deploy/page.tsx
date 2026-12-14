import { PageHero } from "@/components/site/PageHero";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { createHash } from "node:crypto";
import bytecode from "@/lib/contracts/bytecode.json";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { DeployPanel } from "@/components/deploy/DeployPanel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Deploy (owner, local only)", robots: { index: false, follow: false } };

// Owner tool, local only: on any public host this route is a 404.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export default async function DeployPage() {
  const host = (await headers()).get("host") ?? "";
  if (!LOCAL_HOST.test(host)) notFound();
  const code = (bytecode as { QlockRegistry: string }).QlockRegistry;
  const sha = createHash("sha256").update(Buffer.from(code.slice(2), "hex")).digest("hex");
  return (
    <>
    <PageHero eyebrow="Owner tool · localhost only" title="Deploy QlockRegistry" />
    <div className="ql-wrap grid max-w-[880px] gap-6 pb-16 pt-12">
      <p className="ql-note">
        Owner tool on localhost only. Creation code {(code.length - 2) / 2} bytes, sha256 <span className="ql-mono ql-break" data-testid="creation-sha">{sha}</span> (the file
        scripts/verify-deployment.mjs compares; <span className="ql-mono">npm run contracts:artifacts</span> prints the same value). The constructor takes no arguments.
      </p>
      {registryLive() ? <p className="ql-alert">Already configured: {CONTRACTS.registry}. Deploying again makes a second, separate registry.</p> : null}
      <DeployPanel bytecode={code} />
    </div>
    </>
  );
}
