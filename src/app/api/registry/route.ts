import { NextResponse } from "next/server";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { allowPublic, tooMany } from "@/lib/guard";
import { readCounts, readIndex } from "@/lib/server/registry";
import { getStore } from "@/lib/server/store";
import { fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/* GET /api/registry: counters read from QlockRegistry and the newest 50 events from its log history (unread ranges named). */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "registry", 30, 600))) return tooMany();
  if (!registryLive()) return NextResponse.json({ deployed: false, status: "QlockRegistry is not deployed yet." }, { headers: { "cache-control": "public, s-maxage=30" } });
  try {
    const fresh = new URL(request.url).searchParams.get("fresh") === "1";
    const [counts, idx] = await Promise.all([readCounts(), readIndex({ fresh })]);
    return ok({ deployed: true, registry: CONTRACTS.registry, counts, head: idx?.head ?? null, gaps: idx?.gaps ?? [], events: (idx?.events ?? []).slice(0, 50), handles: idx?.handles ?? {} }, 15);
  } catch (e) {
    return fail(e);
  }
}
