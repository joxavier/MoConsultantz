import { addDays, candidateSlots, isOpenSlot, torontoDate, torontoTime, type Interval } from "@/lib/booking";
import { calendarBusy, isCalendarConfigured } from "@/lib/bookingCalendar";
import { isStoreConfigured, takenIntervals } from "@/lib/bookingStore";

// Everything that blocks a slot between two instants: bookings already made
// on the site and, when connected, the host's Google Calendar. Throws if a
// configured source can't be read, so no slot is offered unchecked.
export async function busyBetween(from: Date, to: Date): Promise<Interval[]> {
  const [taken, calendar] = await Promise.all([
    isStoreConfigured() ? takenIntervals() : Promise.resolve([] as Interval[]),
    isCalendarConfigured() ? calendarBusy(from, to) : Promise.resolve([] as Interval[]),
  ]);
  return [...taken, ...calendar];
}

// Open slots per Toronto date, from `fromDate` for `days` days.
export async function openSlots(fromDate: string, days: number, minutes: number, now = new Date()) {
  const dates = Array.from({ length: days }, (_, i) => addDays(fromDate, i));
  const from = torontoTime(dates[0], 0);
  const to = torontoTime(addDays(dates[dates.length - 1], 1), 0);
  const busy = await busyBetween(from, to);
  return dates.map((date) => ({
    date,
    slots: candidateSlots(date, minutes, now)
      .filter((slot) => isOpenSlot(slot, minutes, busy, now))
      .map((slot) => slot.toISOString()),
  }));
}

export const todayInToronto = () => torontoDate(new Date());
