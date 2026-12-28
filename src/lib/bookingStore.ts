import { getSheets, readTab } from "@/lib/googleSheets";
import { chInsert, chQuery, chTime, isClickHouseConfigured } from "@/lib/clickhouse";
import type { Interval } from "@/lib/booking";

// Where bookings are kept: the ClickHouse bookings table once CLICKHOUSE_URL
// is set (POST /api/platform/admin/import copies the old ones across), else
// the "Bookings" tab of the site's Google Sheet (GOOGLE_SHEET_ID), one row
// each. With ClickHouse, BOOKINGS_SHEET_MIRROR=1 keeps writing a copy to the
// Sheet too, best effort, for anyone who still reads bookings there.
//
// A card or PayPal booking waits as "pending_payment" (holding its slot for
// 30 minutes) until the payment completes; a Bitcoin booking waits as
// "pending_bitcoin" (held 12 hours) until the owner confirms the payment
// arrived. "Payment" records how it was paid: stripe:<session>,
// paypal:<order> or btc:<amount>.

export const BOOKINGS_TAB = "Bookings";
const HEADERS = ["Booking ID", "Created", "Host", "Service", "Start", "End", "Name", "Email", "Phone", "Notes", "Price USD", "Status", "Payment", "Meet Link"];
export const PENDING_HOLD_MS = 30 * 60_000;
export const BITCOIN_HOLD_MS = 12 * 60 * 60_000;

export type BookingStatus = "confirmed" | "pending_payment" | "pending_bitcoin" | "cancelled";

export type BookingRecord = {
  id: string;
  created: string;
  host: string;
  service: string;
  start: string; // ISO, UTC
  end: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
  priceUsd: number;
  status: BookingStatus;
  paymentRef: string;
  meetLink: string;
};

const sheetsConfigured = () => Boolean(process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);
const useClickHouse = () => isClickHouseConfigured();
const mirrorToSheet = () => useClickHouse() && process.env.BOOKINGS_SHEET_MIRROR === "1" && sheetsConfigured();

export const isStoreConfigured = () => useClickHouse() || sheetsConfigured();

// Whether a booking still holds its slot.
const holdsSlot = (b: Pick<BookingRecord, "status" | "created">, now: number) =>
  b.status === "confirmed" ||
  (b.status === "pending_payment" && now - Date.parse(b.created) < PENDING_HOLD_MS) ||
  (b.status === "pending_bitcoin" && now - Date.parse(b.created) < BITCOIN_HOLD_MS);

// ---------- Google Sheet ----------

const toRow = (b: BookingRecord) => [b.id, b.created, b.host, b.service, b.start, b.end, b.name, b.email, b.phone, b.notes, String(b.priceUsd), b.status, b.paymentRef, b.meetLink];

export const fromRow = (row: string[]): BookingRecord => ({
  id: row[0] ?? "",
  created: row[1] ?? "",
  host: row[2] ?? "",
  service: row[3] ?? "",
  start: row[4] ?? "",
  end: row[5] ?? "",
  name: row[6] ?? "",
  email: row[7] ?? "",
  phone: row[8] ?? "",
  notes: row[9] ?? "",
  priceUsd: Number(row[10]) || 0,
  status: (row[11] as BookingStatus) || "confirmed",
  paymentRef: row[12] ?? "",
  meetLink: row[13] ?? "",
});

const sheetId = () => {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID is not set");
  return id;
};

// Every booking in the Sheet (also used by the import route).
export async function sheetBookings() {
  const rows = await readTab(sheetId(), BOOKINGS_TAB, HEADERS);
  if (rows.length === 0) {
    await getSheets().spreadsheets.values.update({ spreadsheetId: sheetId(), range: `${BOOKINGS_TAB}!A1`, valueInputOption: "RAW", requestBody: { values: [HEADERS] } });
  }
  return rows.slice(1).map((row) => row.map(String));
}

async function sheetAdd(booking: BookingRecord) {
  await sheetBookings(); // makes sure the tab and its headers exist
  await getSheets().spreadsheets.values.append({
    spreadsheetId: sheetId(),
    range: `${BOOKINGS_TAB}!A:N`,
    valueInputOption: "RAW",
    requestBody: { values: [toRow(booking)] },
  });
}

async function sheetGet(id: string) {
  const rows = await sheetBookings();
  const index = rows.findIndex((row) => row[0] === id);
  return index >= 0 ? { booking: fromRow(rows[index]), rowNumber: index + 2 } : null;
}

async function sheetWrite(rowNumber: number, booking: BookingRecord) {
  await getSheets().spreadsheets.values.update({
    spreadsheetId: sheetId(),
    range: `${BOOKINGS_TAB}!A${rowNumber}:N${rowNumber}`,
    valueInputOption: "RAW",
    requestBody: { values: [toRow(booking)] },
  });
}

// The mirror never fails a booking.
async function mirror(booking: BookingRecord) {
  if (!mirrorToSheet()) return;
  try {
    const found = await sheetGet(booking.id);
    if (found) await sheetWrite(found.rowNumber, booking);
    else await sheetAdd(booking);
  } catch (error: any) {
    console.error("[bookings] Sheet mirror failed:", error?.message || error);
  }
}

// ---------- ClickHouse ----------

const isoFrom = (value: string) => (value ? new Date(value.endsWith("Z") || value.includes("+") ? value : `${value.replace(" ", "T")}Z`).toISOString() : "");
const chDate = (iso: string) => {
  const date = new Date(iso);
  return chTime(Number.isNaN(date.getTime()) ? new Date(0) : date);
};

const fromCh = (row: any): BookingRecord => ({
  id: row.booking_id,
  created: isoFrom(row.created_at),
  host: row.host,
  service: row.service,
  start: isoFrom(row.start_at),
  end: isoFrom(row.end_at),
  name: row.name,
  email: row.email,
  phone: row.phone,
  notes: row.notes,
  priceUsd: Number(row.price_usd) || 0,
  status: row.status as BookingStatus,
  paymentRef: row.payment_ref,
  meetLink: row.meet_link,
});

// The Mo ID account with this email, if any. Never blocks a booking.
async function accountFor(email: string) {
  if (!email) return null;
  try {
    const { findAccountId } = await import("@/lib/platform/identity");
    return await findAccountId({ kind: "email", value: email });
  } catch {
    return null;
  }
}

export async function writeBookingRow(booking: BookingRecord, accountId?: string | null) {
  await chInsert("bookings", [
    {
      booking_id: booking.id,
      host: booking.host,
      service: booking.service,
      start_at: chDate(booking.start),
      end_at: chDate(booking.end),
      name: booking.name,
      email: booking.email.trim().toLowerCase(),
      phone: booking.phone,
      notes: booking.notes,
      price_usd: booking.priceUsd,
      status: booking.status,
      payment_ref: booking.paymentRef,
      meet_link: booking.meetLink,
      account_id: accountId === undefined ? await accountFor(booking.email) : accountId,
      created_at: chDate(booking.created || new Date().toISOString()),
      updated_at: chTime(),
    },
  ]);
}

async function chGet(id: string) {
  const rows = await chQuery("SELECT * FROM bookings FINAL WHERE booking_id = {id:String} LIMIT 1", { id });
  return rows[0] ? { booking: fromCh(rows[0]), accountId: (rows[0] as any).account_id as string | null } : null;
}

// ---------- the store ----------

// Slots already taken: confirmed bookings, and payments still in progress.
export async function takenIntervals(now = Date.now()): Promise<Interval[]> {
  const bookings = useClickHouse()
    ? (
        await chQuery(
          "SELECT * FROM bookings FINAL WHERE status IN ('confirmed', 'pending_payment', 'pending_bitcoin') AND end_at > now64(3) - INTERVAL 1 DAY",
        )
      ).map(fromCh)
    : (await sheetBookings()).map(fromRow);
  return bookings
    .filter((b) => holdsSlot(b, now))
    .map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }))
    .filter((interval) => Number.isFinite(interval.start) && Number.isFinite(interval.end));
}

export async function addBooking(booking: BookingRecord) {
  if (!useClickHouse()) return sheetAdd(booking);
  await writeBookingRow(booking);
  await mirror(booking);
}

export async function getBooking(id: string): Promise<{ booking: BookingRecord } | null> {
  if (!useClickHouse()) return sheetGet(id);
  const found = await chGet(id);
  return found ? { booking: found.booking } : null;
}

export async function updateBooking(id: string, patch: Partial<BookingRecord>) {
  if (!useClickHouse()) {
    const found = await sheetGet(id);
    if (!found) throw new Error(`Booking ${id} not found`);
    const booking = { ...found.booking, ...patch };
    await sheetWrite(found.rowNumber, booking);
    return booking;
  }
  const found = await chGet(id);
  if (!found) throw new Error(`Booking ${id} not found`);
  const booking = { ...found.booking, ...patch, id };
  await writeBookingRow(booking, found.accountId);
  await mirror(booking);
  return booking;
}
