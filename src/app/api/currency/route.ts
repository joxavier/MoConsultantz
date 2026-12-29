import { NextResponse } from "next/server";
import { currencyFor } from "@/lib/servicePrice";

export const dynamic = "force-dynamic";

// The visitor's currency, from the country Vercel sees them in. Nothing is stored.
export async function GET(req: Request) {
  return NextResponse.json({ currency: currencyFor(req.headers.get("x-vercel-ip-country")) }, { headers: { "Cache-Control": "private, no-store" } });
}
