import { chQuery } from "@/lib/clickhouse";
import { fromRow, sheetBookings, writeBookingRow } from "@/lib/bookingStore";

// Copies the Sheet's Bookings tab into ClickHouse. Bookings already there
// are left alone (ClickHouse is the record once it's on), so it's safe to
// run again.
export async function importSheetBookings(rows?: string[][]) {
  const existing = new Set((await chQuery<{ booking_id: string }>("SELECT DISTINCT booking_id FROM bookings")).map((row) => row.booking_id));
  let added = 0;
  let skipped = 0;
  for (const booking of (rows ?? (await sheetBookings())).map(fromRow)) {
    if (!booking.id || existing.has(booking.id) || Number.isNaN(Date.parse(booking.start))) {
      skipped++;
      continue;
    }
    await writeBookingRow(booking);
    existing.add(booking.id);
    added++;
  }
  return { added, skipped };
}
