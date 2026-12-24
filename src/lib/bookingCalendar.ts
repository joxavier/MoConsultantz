import { randomUUID } from "crypto";
import { google } from "googleapis";
import type { Interval } from "@/lib/booking";

// The host's Google Calendar, through the site's Google service account
// (GOOGLE_CLIENT_EMAIL / GOOGLE_PRIVATE_KEY):
// - free/busy: slots overlapping anything on the calendar aren't offered.
// - events: each confirmed booking is added, with a Google Meet link when
//   Google allows the service account to create one.
//
// Setup: BOOKING_CALENDAR_ID is the calendar's ID (for a personal calendar,
// its Gmail address). In Google Calendar → Settings → that calendar → "Share
// with specific people", add the service account's email with "Make changes to
// events" (or "See only free/busy", for availability without adding events).

export const calendarId = () => process.env.BOOKING_CALENDAR_ID || "";
export const isCalendarConfigured = () => Boolean(calendarId() && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);

function calendarApi() {
  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_CLIENT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    },
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });
  return google.calendar({ version: "v3", auth });
}

const busyCache = new Map<string, { intervals: Interval[]; expires: number }>();

// Busy times between two instants, cached for a minute.
export async function calendarBusy(from: Date, to: Date): Promise<Interval[]> {
  if (!isCalendarConfigured()) return [];
  const key = `${from.toISOString()}|${to.toISOString()}`;
  const cached = busyCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.intervals;

  const response = await calendarApi().freebusy.query({
    requestBody: { timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: calendarId() }] },
  });
  const calendar = response.data.calendars?.[calendarId()];
  if (calendar?.errors?.length) throw new Error(`Calendar free/busy failed: ${calendar.errors.map((e) => e.reason).join(", ")}`);
  const intervals = (calendar?.busy || []).map((slot) => ({ start: Date.parse(slot.start!), end: Date.parse(slot.end!) }));
  if (busyCache.size > 200) busyCache.clear();
  busyCache.set(key, { intervals, expires: Date.now() + 60_000 });
  return intervals;
}

export const clearBusyCache = () => busyCache.clear();

// Adds the booking to the calendar; returns its Google Meet link, if any.
export async function addCalendarEvent(event: { summary: string; description: string; start: Date; end: Date }): Promise<string | null> {
  if (!isCalendarConfigured()) return null;
  const api = calendarApi();
  const base = {
    calendarId: calendarId(),
    requestBody: {
      summary: event.summary,
      description: event.description,
      start: { dateTime: event.start.toISOString() },
      end: { dateTime: event.end.toISOString() },
    },
  };
  try {
    const created = await api.events.insert({
      ...base,
      conferenceDataVersion: 1,
      requestBody: { ...base.requestBody, conferenceData: { createRequest: { requestId: randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } } },
    });
    return created.data.hangoutLink || null;
  } catch (error: any) {
    // Some accounts can't create Meet links from a service account; add the
    // event without one rather than lose it.
    console.error("Calendar event with Meet failed, retrying without:", error?.message || error);
    await api.events.insert(base);
    return null;
  }
}
