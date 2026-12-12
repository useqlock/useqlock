import { NextResponse } from "next/server";
import { isAddress } from "@/config/brand";
import { allowPublic, tooMany } from "@/lib/guard";
import { readTokenMeta } from "@/lib/server/registry";
import { getStore } from "@/lib/server/store";
import { fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";

/* GET /api/token?address=0x…: code size, symbol, name, decimals of any address, read from the chain. Names are data, not checked. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "token", 60, 900))) return tooMany();
  const a = new URL(request.url).searchParams.get("address") ?? "";
  if (!isAddress(a)) return NextResponse.json({ error: "address must be 0x + 40 hex." }, { status: 400 });
  try {
    return ok({ address: a.toLowerCase(), ...(await readTokenMeta(a)) }, 60);
  } catch (e) {
    return fail(e);
  }
}
