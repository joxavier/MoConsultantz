import { NextResponse } from "next/server";
import { adminBody, adminGuard, adminJson, adminText } from "@/lib/platform/adminRoute";
import { auditToCsv, buildAudit, getAudit, listAudits, saveAudit } from "@/lib/reserveTrades";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

// Audit of every reserve asset against the trade ledger. Admin key.
//   GET ?asOf=YYYY-MM-DD   → a fresh audit (&format=csv to download)
//   GET ?saved=1           → saved audits;  ?id=<audit id> → one saved audit
//   POST {"asOf":"…"}      → runs the audit and saves it as a permanent record
export async function GET(req: Request) {
  const denied = adminGuard(req, "the audit");
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  if (params.get("saved")) return adminJson({ audits: await listAudits() });
  const id = params.get("id");
  const asOf = params.get("asOf");
  if (!id && asOf && !isDate(asOf)) return adminJson({ error: "asOf must look like 2026-12-31." }, 400);
  const report = id ? await getAudit(id) : await buildAudit(params.get("asOf") || new Date().toISOString().slice(0, 10), new URL(req.url).origin);
  if (!report) return adminJson({ error: "No such audit." }, 404);
  if (params.get("format") === "csv") {
    return new NextResponse(auditToCsv(report), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="reserve-audit-${report.asOf}.csv"`, "Cache-Control": "no-store" },
    });
  }
  return adminJson({ report });
}

export async function POST(req: Request) {
  const denied = adminGuard(req, "the audit");
  if (denied) return denied;
  const asOf = adminText((await adminBody(req)).asOf, 10);
  if (!isDate(asOf)) return adminJson({ error: "asOf must look like 2026-12-31." }, 400);
  const report = await buildAudit(asOf, new URL(req.url).origin);
  const id = await saveAudit(report);
  return adminJson({ ok: true, id, report });
}
