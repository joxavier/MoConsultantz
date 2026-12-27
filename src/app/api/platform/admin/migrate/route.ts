import { NextResponse } from "next/server";
import { chCommand, chDatabase, isClickHouseConfigured } from "@/lib/clickhouse";
import { isAdmin } from "@/lib/platform/keys";
import { SCHEMA } from "@/lib/platform/schema";

export const dynamic = "force-dynamic";

// Creates Mo's ClickHouse database and tables. Safe to run again.
//   curl -X POST https://modevz.ca/api/platform/admin/migrate -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  if (!isClickHouseConfigured()) return NextResponse.json({ error: "CLICKHOUSE_URL isn't set." }, { status: 503 });
  const database = chDatabase();
  if (!/^[a-z_][a-z0-9_]*$/i.test(database)) return NextResponse.json({ error: "Bad CLICKHOUSE_DATABASE." }, { status: 400 });
  try {
    await chCommand(`CREATE DATABASE IF NOT EXISTS ${database}`, {}, { database: "default" });
    for (const statement of SCHEMA) await chCommand(statement);
    return NextResponse.json({ ok: true, database, statements: SCHEMA.length });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Migration failed." }, { status: 500 });
  }
}
