import { NextResponse } from "next/server";
import ankConfig from "@/data/ankConfig.json";
import { readSquadsVault, SquadsError, type SquadsVault } from "@/lib/ank/squads";

// GET /api/ank/vault?address=<squads multisig> — view-only read of a Squads
// v4 vault (public on-chain data). Without an address, the configured one.
// Cached briefly: public Solana RPCs rate-limit hard.
const TTL_MS = 30_000;
const cache = new Map<string, { at: number; data: SquadsVault }>();

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const address = (params.get("address") || ankConfig.squadsMultisig || "").trim();
  if (!address) return NextResponse.json({ configured: false }, { status: 200 });
  if (address.length > 50) return NextResponse.json({ error: "That isn't a Solana address." }, { status: 400 });

  const hit = cache.get(address);
  if (hit && Date.now() - hit.at < TTL_MS) return NextResponse.json({ configured: true, vault: hit.data });
  try {
    const data = await readSquadsVault(address);
    if (cache.size > 200) cache.clear();
    cache.set(address, { at: Date.now(), data });
    return NextResponse.json({ configured: true, vault: data });
  } catch (error) {
    if (error instanceof SquadsError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("Ank vault read failed:", error);
    return NextResponse.json({ error: "Couldn't read the vault from Solana right now. Try again shortly." }, { status: 502 });
  }
}
