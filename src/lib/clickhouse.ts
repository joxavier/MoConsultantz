// A small client for ClickHouse's HTTP interface, for Mo's own ClickHouse
// servers. Configured with:
//   CLICKHOUSE_URL       e.g. https://clickhouse.example.com:8443
//   CLICKHOUSE_USER      (default "default")
//   CLICKHOUSE_PASSWORD
//   CLICKHOUSE_DATABASE  (default "mo")
// Unset CLICKHOUSE_URL and everything that uses it falls back to what it did
// before (Google Sheets, environment lists).
//
// Values are always sent as ClickHouse query parameters ({name:Type} in the
// SQL, param_name in the request), never pasted into the SQL text.

const TIMEOUT_MS = 8000;

export const isClickHouseConfigured = () => Boolean(process.env.CLICKHOUSE_URL);

export type ChParams = Record<string, string | number | boolean | null | undefined>;

export const chDatabase = () => process.env.CLICKHOUSE_DATABASE || "mo";

function endpoint(params: ChParams = {}, extra: Record<string, string> = {}) {
  const url = new URL(process.env.CLICKHOUSE_URL!);
  url.searchParams.set("database", chDatabase());
  // Return JSON numbers for 64-bit integers, and wait for inserts to land.
  url.searchParams.set("output_format_json_quote_64bit_integers", "0");
  url.searchParams.set("date_time_output_format", "iso");
  for (const [key, value] of Object.entries(extra)) url.searchParams.set(key, value);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    url.searchParams.set(`param_${key}`, value === null ? "\\N" : typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  }
  return url;
}

async function send(url: URL, body: string) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-ClickHouse-User": process.env.CLICKHOUSE_USER || "default",
      "X-ClickHouse-Key": process.env.CLICKHOUSE_PASSWORD || "",
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`ClickHouse ${response.status}: ${text.slice(0, 300)}`);
  return text;
}

// Rows of a SELECT, as objects.
export async function chQuery<T = Record<string, unknown>>(sql: string, params?: ChParams): Promise<T[]> {
  const text = await send(endpoint(params), `${sql.trim().replace(/;$/, "")}\nFORMAT JSONEachRow`);
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as T);
}

// DDL or any statement without a result. `database` overrides the default
// (e.g. "default" to create Mo's database before it exists).
export async function chCommand(sql: string, params?: ChParams, options: { database?: string } = {}) {
  await send(endpoint(params, options.database ? { database: options.database } : {}), sql);
}

// Inserts rows (objects keyed by column name). Waits until they're written.
export async function chInsert(table: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  if (!/^[a-z_][a-z0-9_]*$/i.test(table)) throw new Error(`Bad table name: ${table}`);
  const body = rows.map((row) => JSON.stringify(row)).join("\n");
  await send(endpoint({}, { query: `INSERT INTO ${table} FORMAT JSONEachRow`, wait_end_of_query: "1" }), body);
}

// ClickHouse DateTime64(3) text for a JS date.
export const chTime = (date = new Date()) => date.toISOString().replace("T", " ").replace("Z", "");
