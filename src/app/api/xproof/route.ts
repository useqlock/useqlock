import { NextResponse } from "next/server";
import { registryLive } from "@/config/contracts";
import { allowPublic, tooMany } from "@/lib/guard";
import { readIndex, readRegistration } from "@/lib/server/registry";
import { checkProof } from "@/lib/server/xproof";
import { getStore } from "@/lib/server/store";
import { fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

/*
 * GET /api/xproof?id=<registration id>: the X proof check for one claim. Handle, signer and post id are read from the chain
 * (QlockRegistry.registration + the Registered event for the handle text), never taken from the request, so this route can
 * only ever fetch the post a claim on chain names.
 */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "xproof", 60, 900))) return tooMany();
  if (!registryLive()) return NextResponse.json({ error: "QlockRegistry is not deployed yet." }, { status: 409 });
  const id = Number(new URL(request.url).searchParams.get("id") ?? "");
  if (!Number.isSafeInteger(id) || id < 1) return NextResponse.json({ error: "id must be a registration number (1 or more)." }, { status: 400 });
  try {
    const r = await readRegistration(id);
    if (!r) return NextResponse.json({ error: "No such registration." }, { status: 404 });
    let handle = (await readIndex())?.handles[r.handleHash];
    if (!handle) handle = (await readIndex({ fresh: true }))?.handles[r.handleHash];
    if (!handle) return NextResponse.json({ error: "The handle text of this claim was not found in the event history yet. Try again in a minute." }, { status: 503 });
    const proof = await checkProof(handle, r.signer, r.proofPostId);
    return ok({ id, handle, signer: r.signer, proofPostId: r.proofPostId.toString(), retiredAt: r.retiredAt, registeredAt: r.registeredAt, where: "Read on the QLOCK server from X's public embed and syndication endpoints (read-only mirrors only when neither can be reached; then the mirror field names the one used); open postUrl to see the post yourself.", ...proof }, 30);
  } catch (e) {
    return fail(e);
  }
}
