import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { isAdmin } from "@/lib/platform/keys";
import { pendingChainPayments, refreshPayment } from "@/lib/platform/payments";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Checks every pending crypto payment from the last day against its chain,
// so payments are marked paid (and projects told) even when nobody has the
// pay page open. Run it every few minutes from any scheduler:
//   curl -X POST https://modevz.ca/api/platform/admin/payments/sweep -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"
// Vercel Cron's GET with CRON_SECRET works too.
const cronAllowed = (req: Request) => {
  const secret = process.env.CRON_SECRET || "";
  const given = req.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  return secret.length >= 16 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
};

async function sweep(req: Request) {
  if (!isAdmin(req) && !cronAllowed(req)) return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  if (!isClickHouseConfigured()) return NextResponse.json({ error: "CLICKHOUSE_URL isn't set." }, { status: 503 });
  const started = Date.now();
  const pending = await pendingChainPayments();
  const counts: Record<string, number> = { checked: 0 };
  for (const payment of pending) {
    if (Date.now() - started > 50_000) break;
    const result = await refreshPayment(payment);
    counts.checked++;
    if (result.status !== "pending") counts[result.status] = (counts[result.status] ?? 0) + 1;
  }
  return NextResponse.json({ ok: true, pending: pending.length, ...counts });
}

export const POST = sweep;
export const GET = sweep;
