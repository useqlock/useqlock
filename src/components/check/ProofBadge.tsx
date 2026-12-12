"use client";

import { useEffect, useState } from "react";
import { ExternalIcon } from "@/components/site/Icons";
import { xproof, type XProofAnswer } from "@/lib/qlock/browser";
import { STATUS_WORDS } from "@/lib/qlock/xpost";

/* The X proof of one claim, fetched from /api/xproof (our server reads X), with the post link so anyone can open it. */
export function ProofBadge({ id, showText = false }: { id: number; showText?: boolean }) {
  const [p, setP] = useState<XProofAnswer | null>(null);
  useEffect(() => {
    let dead = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    xproof(id).then((r) => {
      if (dead) return;
      setP(r);
      // A claim made seconds ago may not be in the server's event index yet: ask once more.
      if (r.status === "unreachable")
        retry = setTimeout(() => xproof(id).then((again) => !dead && setP(again)), 4_000);
    });
    return () => {
      dead = true;
      clearTimeout(retry);
    };
  }, [id]);
  if (!p) return <span className="ql-chip">checking X…</span>;
  const cls = p.status === "proven" ? "good" : p.status === "unreachable" ? "warn" : "bad";
  return (
    <span className="inline-grid gap-1" data-testid={`proof-${id}`} data-status={p.status}>
      <span className="flex flex-wrap items-center gap-2">
        <span className={`ql-chip ${cls}`} title={STATUS_WORDS[p.status]}>
          {p.status === "proven" ? "X proof valid" : p.status === "unreachable" ? "X not reachable" : "no valid X proof"}
        </span>
        {p.postUrl ? (
          <a className="ql-link inline-flex items-center gap-1 text-[13px]" href={p.postUrl} target="_blank" rel="noreferrer">
            open post <ExternalIcon size={11} />
          </a>
        ) : null}
      </span>
      {showText ? <span className="ql-small">{STATUS_WORDS[p.status]}</span> : null}
      {showText && p.text ? <span className="ql-small italic">&ldquo;{p.text}&rdquo;</span> : null}
    </span>
  );
}
