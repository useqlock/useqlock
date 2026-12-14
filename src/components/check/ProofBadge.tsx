"use client";

import { useEffect, useState } from "react";
import { ProofView } from "@/components/check/ProofView";
import { xproof, type XProofAnswer } from "@/lib/qlock/browser";

/* The X proof of one claim, fetched from /api/xproof (our server reads X), with the post link so anyone can open it. */
export function ProofBadge({ id, showText = false }: { id: number; showText?: boolean }) {
  const [p, setP] = useState<XProofAnswer | null>(null);
  useEffect(() => {
    let dead = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    xproof(id).then((r) => {
      if (dead) return;
      // A claim made seconds ago may not be in the server's event index yet: keep "checking X…" and ask once more, so a
      // fresh claim does not flash "X not reachable" before the real answer.
      if (r.status === "unreachable") retry = setTimeout(() => xproof(id).then((again) => !dead && setP(again)), 4_000);
      else setP(r);
    });
    return () => {
      dead = true;
      clearTimeout(retry);
    };
  }, [id]);
  if (!p) return <span className="ql-chip">checking X…</span>;
  return <ProofView id={id} p={p} showText={showText} />;
}
