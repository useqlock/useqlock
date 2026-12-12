"use client";

import { useState } from "react";
import { checkSlh, type SlhCheck } from "@/lib/qlock/browser";
import { explain } from "@/lib/client";

/* Verifies one announcement's SLH-DSA signature in this browser (log → hash on chain → FIPS 205 verify), on demand. */
export function SlhVerify({ signer, token }: { signer: string; token: string }) {
  const [r, setR] = useState<SlhCheck | "run" | null>(null);
  if (r === null)
    return (
      <button type="button" className="ql-link text-[13px]" onClick={() => (setR("run"), checkSlh(signer, token).then(setR, (e) => setR({ state: "unavailable", reason: explain(e) })))} data-testid="slh-verify">
        verify in this browser
      </button>
    );
  if (r === "run") return <span className="ql-small">verifying…</span>;
  if (r.state === "valid")
    return (
      <span className="ql-chip good" data-testid="slh-verify-result" data-state="valid">
        valid ({r.ms} ms)
      </span>
    );
  if (r.state === "none") return <span className="ql-small">no signature</span>;
  return (
    <span className={`ql-chip ${r.state === "invalid" ? "bad" : "warn"}`} title={r.reason} data-testid="slh-verify-result" data-state={r.state}>
      {r.state === "invalid" ? "invalid" : "not checked"}: {r.reason}
    </span>
  );
}
