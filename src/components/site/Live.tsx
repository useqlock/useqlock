"use client";

import { useEffect, useRef, useState } from "react";
import { CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { useJson } from "@/lib/useJson";

type Health = { ok: boolean; chainId: number | null; latestBlock: number | null };
type Registry = { deployed: boolean; counts?: { registrationCount: number | null; announcementCount: number | null; revocationCount: number | null; activeAnnouncementCount: number | null } };

/** A number that counts up once when it first appears (skipped under reduced motion). */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    first.current = false;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 500);
      setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown.toLocaleString("en-US")}</>;
}

/** The thin strip under the navbar: the honest state of the registry and the chain head, read live. */
export function StateStrip() {
  const { data } = useJson<Health>("/api/health", 12_000);
  return (
    <div className="ql-strip" data-testid="state-strip">
      <div className="ql-wrap flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
        <span className="inline-flex items-center gap-2">
          <span className="ql-dot" data-off={data ? String(!data.ok) : "true"} />
          {data?.latestBlock ? (
            <span>
              {CHAIN.name} block <span className="ql-mono text-lime">{data.latestBlock.toLocaleString("en-US")}</span>
            </span>
          ) : (
            <span>Reading {CHAIN.name}…</span>
          )}
        </span>
        <span className="text-muted">
          {registryLive() ? (
            <>
              QlockRegistry{" "}
              <a className="ql-link ql-mono" href={`${explorerAddress(CONTRACTS.registry)}?tab=logs`} target="_blank" rel="noreferrer">
                {CONTRACTS.registry.slice(0, 8)}…
              </a>{" "}
              is live. No owner, no admin.
            </>
          ) : (
            <>QlockRegistry is written and tested, not deployed yet: no project can sign until it is.</>
          )}
        </span>
      </div>
    </div>
  );
}

/** Registry counters read from the contract (or the not-deployed state). */
export function RegistryCounts() {
  const { data, error } = useJson<Registry>(registryLive() ? "/api/registry" : null, 30_000);
  const LABELS = ["Handle claims", "Announcements", "Active now", "Revokes"];
  if (!registryLive())
    return (
      <div className="grid gap-5">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4" aria-hidden="true">
          {LABELS.map((label, i) => (
            <div key={label} className="ql-card grid gap-6 p-6" data-reveal style={{ ["--i" as string]: i }}>
              <p className="ql-label">{label}</p>
              <p className="ql-counter text-faint">—</p>
            </div>
          ))}
        </div>
        <p className="ql-body" data-testid="counts-off">
          Not deployed yet, so there are no claims, announcements or revokes to count. These numbers will be read from the contract, never typed in.
        </p>
      </div>
    );
  const c = data?.counts;
  const items: [string, number | null | undefined][] = [
    ["Handle claims", c?.registrationCount],
    ["Announcements", c?.announcementCount],
    ["Active now", c?.activeAnnouncementCount],
    ["Revokes", c?.revocationCount],
  ];
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4" data-testid="counts">
      {items.map(([label, v]) => (
        <div key={label} className="ql-card grid gap-6 p-6">
          <p className="ql-label">{label}</p>
          <p className="ql-counter">{typeof v === "number" ? <CountUp value={v} /> : error ? "—" : "…"}</p>
        </div>
      ))}
    </div>
  );
}

/** The stats row of the security section: fixed numbers from the code (passed in) and the live count of announced contract
 *  addresses read from QlockRegistry ("—" until it is deployed; never typed in). */
export function RegistryStats({ fixed }: { fixed: [string, string][] }) {
  const live = registryLive();
  const { data, error } = useJson<Registry>(live ? "/api/registry" : null, 30_000);
  const n = data?.counts?.announcementCount;
  return (
    <div className="ql-stats" data-testid={live ? "counts" : undefined}>
      <div className="ql-stats-row">
        {fixed.map(([v, label]) => (
          <div key={label} className="grid justify-items-center gap-2 text-center" data-reveal>
            <p className="ql-stat-num">{v}</p>
            <p className="ql-stat-label">{label}</p>
          </div>
        ))}
        <div className="grid justify-items-center gap-2 text-center" data-reveal>
          <p className="ql-stat-num">{live && typeof n === "number" ? <CountUp value={n} /> : live && !error ? "…" : "—"}</p>
          <p className="ql-stat-label">Contract addresses announced</p>
        </div>
      </div>
      {!live ? (
        <p className="ql-stat-note" data-testid="counts-off">
          QlockRegistry is not deployed yet, so nothing is announced. The count will be read from the contract, never typed in.
        </p>
      ) : n === 0 ? (
        <p className="ql-stat-note" data-testid="counts-empty">
          QlockRegistry is on chain and no contract address has been announced yet. The count is read from the contract.
        </p>
      ) : null}
    </div>
  );
}
