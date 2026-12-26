import { NextResponse } from "next/server";
import { getReservePerps } from "@/lib/reservePerps";

export const dynamic = "force-dynamic";

// The reserve's live perp positions (Hyperliquid), cached for 10 seconds.
export async function GET() {
  const data = await getReservePerps();
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20" } });
}
