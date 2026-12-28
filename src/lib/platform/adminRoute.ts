import { NextResponse } from "next/server";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { isAdmin } from "@/lib/platform/keys";

// Shared helpers for the admin editing routes under /api/platform/admin.
const NO_STORE = { "Cache-Control": "no-store" };
export const adminJson = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

// A response to return when the call isn't allowed, else null.
export function adminGuard(req: Request, what: string) {
  if (!isAdmin(req)) return adminJson({ error: "Not authorized." }, 401);
  if (!isClickHouseConfigured()) return adminJson({ error: `CLICKHOUSE_URL isn't set; ${what} still comes from the Google Sheet.` }, 503);
  return null;
}

export async function adminBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const value = await req.json();
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const adminText = (value: unknown, max = 200) => (typeof value === "string" ? value.trim().slice(0, max) : "");
