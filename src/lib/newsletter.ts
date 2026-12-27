import { chInsert, chQuery, chTime, isClickHouseConfigured } from "@/lib/clickhouse";
import { getSheets, readTab } from "@/lib/googleSheets";
import type { ProjectKey } from "@/lib/platform/projects";

// The newsletter list. In ClickHouse (the newsletter table) when
// CLICKHOUSE_URL is set; otherwise the "Newsletter" tab of the site's Google
// Sheet (GOOGLE_SHEET_ID): column A is the time, B the email, C where the
// signup came from. POST /api/platform/admin/import copies the tab across.

const TAB = "Newsletter";
const HEADERS = ["Timestamp", "Email", "Source"];

export const normalizeNewsletterEmail = (email: string) => email.trim().toLowerCase();

async function subscribedInClickHouse(project: ProjectKey, email: string) {
  const rows = await chQuery<{ subscribed: number }>(
    "SELECT subscribed FROM newsletter FINAL WHERE project = {project:String} AND email = {email:String} LIMIT 1",
    { project, email },
  );
  return rows[0] ? rows[0].subscribed === 1 : null;
}

// Adds the email unless it's already on the list. Returns false when it was
// already there.
export async function addToNewsletter(email: string, source: string, project: ProjectKey = "mo") {
  const wanted = normalizeNewsletterEmail(email);

  if (isClickHouseConfigured()) {
    if ((await subscribedInClickHouse(project, wanted)) === true) return false;
    const time = chTime();
    await chInsert("newsletter", [{ project, email: wanted, source: source.slice(0, 120), subscribed: 1, created_at: time, updated_at: time }]);
    return true;
  }

  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SHEET_ID is not set");
  const rows = await readTab(spreadsheetId, TAB, HEADERS);
  if (rows.some((row) => normalizeNewsletterEmail(String(row[1] ?? "")) === wanted)) return false;
  await getSheets().spreadsheets.values.append({
    spreadsheetId,
    range: `${TAB}!A:C`,
    // RAW so an address that looks like a formula is stored as text.
    valueInputOption: "RAW",
    requestBody: { values: [[new Date().toISOString(), wanted, source]] },
  });
  return true;
}

// Takes the email off the list. Returns false when it wasn't on it.
export async function removeFromNewsletter(email: string, project: ProjectKey = "mo") {
  const wanted = normalizeNewsletterEmail(email);

  if (isClickHouseConfigured()) {
    if ((await subscribedInClickHouse(project, wanted)) !== true) return false;
    const time = chTime();
    await chInsert("newsletter", [{ project, email: wanted, source: "", subscribed: 0, created_at: time, updated_at: time }]);
    return true;
  }

  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SHEET_ID is not set");
  const rows = await readTab(spreadsheetId, TAB, HEADERS);
  const index = rows.findIndex((row, i) => i > 0 && normalizeNewsletterEmail(String(row[1] ?? "")) === wanted);
  if (index < 1) return false;
  // Delete the row from the Newsletter tab itself (looked up by name).
  const sheets = getSheets();
  const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: "sheets.properties(sheetId,title)" });
  const sheetId = meta.data.sheets?.find((sheet) => sheet.properties?.title === TAB)?.properties?.sheetId;
  if (sheetId === undefined || sheetId === null) throw new Error(`No "${TAB}" tab in the sheet`);
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: { requests: [{ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: index, endIndex: index + 1 } } }] },
  });
  return true;
}

// Bulk copy from the sheet into ClickHouse, keeping existing subscribers.
export async function importNewsletterRows(rows: { time: string; email: string; source: string }[], project: ProjectKey = "mo") {
  const existing = new Set(
    (await chQuery<{ email: string }>("SELECT email FROM newsletter FINAL WHERE project = {project:String}", { project })).map((row) => row.email),
  );
  const fresh = new Map<string, { time: string; source: string }>();
  for (const row of rows) {
    const email = normalizeNewsletterEmail(row.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || existing.has(email) || fresh.has(email)) continue;
    fresh.set(email, { time: row.time, source: row.source });
  }
  const toTime = (value: string) => {
    const date = new Date(value);
    return chTime(Number.isNaN(date.getTime()) ? new Date() : date);
  };
  await chInsert(
    "newsletter",
    Array.from(fresh, ([email, row]) => ({ project, email, source: row.source.slice(0, 120), subscribed: 1, created_at: toTime(row.time), updated_at: toTime(row.time) })),
  );
  return { added: fresh.size, skipped: rows.length - fresh.size };
}
