import { NextResponse } from "next/server";
import { getMoCoinPrice } from "@/lib/mocoinPrice";

export const dynamic = "force-dynamic";

// MoCoin's live price from its pool. The CDN answers for ten seconds, so
// Solana is read a few times a minute however busy the site is.
export async function GET() {
  try {
    return NextResponse.json(await getMoCoinPrice(), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=10, stale-while-revalidate=20" },
    });
  } catch (error: any) {
    console.error("MoCoin price unavailable:", error?.message || error);
    return NextResponse.json({ error: "MoCoin's price is unavailable right now." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
