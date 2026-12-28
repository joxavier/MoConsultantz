import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// GET /api/sky/location: the visitor's approximate place (about a city), from
// the headers Vercel adds to each request, for the home page's star map. No
// lookup is made and nothing is stored. { location: null } when unknown, e.g.
// in local development.
export function GET(req: NextRequest) {
  const read = (name: string) => {
    const value = req.headers.get(name);
    return value ? Number(value) : NaN;
  };
  const lat = read("x-vercel-ip-latitude");
  const lon = read("x-vercel-ip-longitude");
  let city: string | null = null;
  try {
    city = decodeURIComponent(req.headers.get("x-vercel-ip-city") || "") || null;
  } catch {
    // A badly encoded name: go without it.
  }
  const known = Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  return NextResponse.json({ location: known ? { lat, lon, city } : null }, { headers: { "Cache-Control": "private, no-store" } });
}
