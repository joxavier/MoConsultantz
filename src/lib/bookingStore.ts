import { getSheets, readTab } from "@/lib/googleSheets";
import type { Interval } from "@/lib/booking";

// Bookings live in the "Bookings" tab of the site's Google Sheet
// (GOOGLE_SHEET_ID), one row each. A card or PayPal booking waits as
// "pending_payment" (holding its slot for 30 minutes) until the payment
// completes; a Bitcoin booking waits as "pending_bitcoin" (held 12 hours) until
// the owner confirms the payment arrived. "Payment" records how it was paid:
// stripe:<session>, paypal:<order> or btc:<amount>.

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

const toRow = (b: BookingRecord) => [b.id, b.created, b.host, b.service, b.start, b.end, b.name, b.email, b.phone, b.notes, String(b.priceUsd), b.status, b.paymentRef, b.meetLink];

const fromRow = (row: string[]): BookingRecord => ({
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

export const isStoreConfigured = () => Boolean(process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);

const sheetId = () => {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID is not set");
  return id;
};

async function allRows() {
  const rows = await readTab(sheetId(), BOOKINGS_TAB, HEADERS);
  if (rows.length === 0) {
    await getSheets().spreadsheets.values.update({ spreadsheetId: sheetId(), range: `${BOOKINGS_TAB}!A1`, valueInputOption: "RAW", requestBody: { values: [HEADERS] } });
  }
  return rows.slice(1).map((row) => row.map(String));
}

// Slots already taken: confirmed bookings, and payments still in progress.
export async function takenIntervals(now = Date.now()): Promise<Interval[]> {
  return (await allRows())
    .map(fromRow)
    .filter(
      (b) =>
        b.status === "confirmed" ||
        (b.status === "pending_payment" && now - Date.parse(b.created) < PENDING_HOLD_MS) ||
        (b.status === "pending_bitcoin" && now - Date.parse(b.created) < BITCOIN_HOLD_MS),
    )
    .map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }))
    .filter((interval) => Number.isFinite(interval.start) && Number.isFinite(interval.end));
}

export async function addBooking(booking: BookingRecord) {
  await allRows(); // makes sure the tab and its headers exist
  await getSheets().spreadsheets.values.append({
    spreadsheetId: sheetId(),
    range: `${BOOKINGS_TAB}!A:N`,
    valueInputOption: "RAW",
    requestBody: { values: [toRow(booking)] },
  });
}

export async function getBooking(id: string) {
  const rows = await allRows();
  const index = rows.findIndex((row) => row[0] === id);
  return index >= 0 ? { booking: fromRow(rows[index]), rowNumber: index + 2 } : null;
}

export async function updateBooking(id: string, patch: Partial<BookingRecord>) {
  const found = await getBooking(id);
  if (!found) throw new Error(`Booking ${id} not found`);
  const booking = { ...found.booking, ...patch };
  await getSheets().spreadsheets.values.update({
    spreadsheetId: sheetId(),
    range: `${BOOKINGS_TAB}!A${found.rowNumber}:N${found.rowNumber}`,
    valueInputOption: "RAW",
    requestBody: { values: [toRow(booking)] },
  });
  return booking;
}
