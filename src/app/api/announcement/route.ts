import { NextResponse } from "next/server";
import { isAddress } from "@/config/brand";
import { registryLive } from "@/config/contracts";
import { allowPublic, tooMany } from "@/lib/guard";
import { lastAnnounce, readIndex } from "@/lib/server/registry";
import { getStore } from "@/lib/server/store";
import { fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";

/*
 * GET /api/announcement?signer=0x…&token=0x…: where the newest Announced event of this pair is (transaction, block, log index).
 * The browser then reads that transaction's receipt from the RPC itself and checks the SLH-DSA signature inside the log, so
 * this route only points at the log; it does not vouch for it.
 */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "ann", 60, 900))) return tooMany();
  if (!registryLive()) return NextResponse.json({ error: "QlockRegistry is not deployed yet." }, { status: 409 });
  const u = new URL(request.url);
  const signer = u.searchParams.get("signer") ?? "";
  const token = u.searchParams.get("token") ?? "";
  const version = Number(u.searchParams.get("version") ?? 0);
  if (!isAddress(signer) || !isAddress(token)) return NextResponse.json({ error: "signer and token must be addresses." }, { status: 400 });
  try {
    let idx = await readIndex();
    let e = idx ? lastAnnounce(idx, signer, token) : undefined;
    if (!e || (version > 0 && e.version < version)) {
      idx = await readIndex({ fresh: true });
      e = idx ? lastAnnounce(idx, signer, token) : undefined;
    }
    if (!e) return NextResponse.json({ found: false, gaps: idx?.gaps ?? [] }, { headers: { "cache-control": "no-store" } });
    return ok({ found: true, tx: e.tx, block: e.block, logIndex: e.logIndex, version: e.version, slh: e.slh }, 15);
  } catch (e) {
    return fail(e);
  }
}
