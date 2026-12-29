// Booking rules shared by the booking form and the server: who you can book,
// what each meeting costs and how long it is, and when slots are open.
// Every meeting is a virtual call (Google Meet). Slots are Monday to Saturday,
// 10:00 to 18:00 Toronto time, every 30 minutes; visitors see them in their own
// time zone. Taken slots come from the Bookings sheet tab and, when connected,
// the host's Google Calendar (see bookingCalendar.ts).

export const BOOKING_TIMEZONE = "America/Toronto";
export const OPEN_DAYS = [1, 2, 3, 4, 5, 6]; // Mon–Sat (0 = Sunday)
export const OPEN_FROM = 10 * 60; // minutes after midnight, Toronto time
export const OPEN_UNTIL = 18 * 60;
export const SLOT_STEP = 30;
export const MIN_LEAD_MINUTES = 12 * 60; // no same-morning surprises
export const MAX_DAYS_AHEAD = 60;
export const MEETING_FORMAT = "Virtual call (Google Meet)";

// `mocoin` is the price, converted to money at MoCoin's live price (servicePrice.ts).
export type BookingService = { key: string; name: string; minutes: number; mocoin: number; description: string };

export type BookingHost = { key: string; name: string; services: BookingService[] };

const JOSH_SERVICES: BookingService[] = [
  { key: "free-consultation", name: "Free Consultation", minutes: 30, mocoin: 0, description: "Talk through your project and whether we're a fit." },
  { key: "branding-strategy", name: "Branding Strategy", minutes: 60, mocoin: 740_000, description: "A working session on positioning, identity and your digital presence." },
  { key: "web-development", name: "Web Development", minutes: 60, mocoin: 9_500_000, description: "Scope, architecture and a plan for your site, app or internal tool." },
  { key: "blockchain-integration", name: "Blockchain Integration", minutes: 60, mocoin: 124_000_000, description: "Solana, tokens, wallets and smart contracts for your business." },
];

export const BOOKING_HOSTS: Record<string, BookingHost> = {
  // The Mo team: the default on modevz.ca/book and the home page.
  mo: { key: "mo", name: "Mo", services: JOSH_SERVICES },
  joxavier: { key: "joxavier", name: "Joshua Xavier", services: JOSH_SERVICES },
  limelight: {
    key: "limelight",
    name: "Emil Kiruba",
    services: [
      { key: "consultation", name: "Consultation", minutes: 60, mocoin: 0, description: "An introductory call." },
      { key: "casting-inquiry", name: "Casting Inquiry", minutes: 60, mocoin: 0, description: "Roles, availability and representation." },
      { key: "project-collaboration", name: "Project Collaboration", minutes: 60, mocoin: 0, description: "Talk through a project together." },
    ],
  },
  primaspaces: {
    key: "primaspaces",
    name: "Joshua Xavier (Prima Spaces)",
    services: [{ key: "free-consultation", name: "Free Consultation", minutes: 30, mocoin: 0, description: "Your goals for Prima Spaces and which plan fits." }],
  },
};

export const getHost = (key: unknown) =>
  typeof key === "string" && Object.prototype.hasOwnProperty.call(BOOKING_HOSTS, key) ? BOOKING_HOSTS[key] : BOOKING_HOSTS.mo;

export const getService = (host: BookingHost, key: unknown) => host.services.find((service) => service.key === key);

// ---------- time zones ----------

// Minutes the zone is ahead of UTC at that instant (Toronto: -300 or -240).
function zoneOffsetMinutes(instant: Date, timeZone = BOOKING_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(instant);
  const name = parts.find((part) => part.type === "timeZoneName")?.value || "GMT";
  const match = name.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] || 0);
  return match[1] === "-" ? -minutes : minutes;
}

// The instant for a wall-clock time in Toronto, e.g. ("2027-01-06", 600) → 10:00.
export function torontoTime(date: string, minutes: number) {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const first = guess - zoneOffsetMinutes(new Date(guess)) * 60_000;
  // Re-check in case the guess and the answer straddle a DST change.
  return new Date(guess - zoneOffsetMinutes(new Date(first)) * 60_000);
}

// "YYYY-MM-DD" of an instant, in Toronto.
export function torontoDate(instant: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: BOOKING_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);
}

export function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

// Every start time on that Toronto date that fits the opening hours and lead time.
export function candidateSlots(date: string, minutes: number, now = new Date()): Date[] {
  if (!OPEN_DAYS.includes(weekday(date))) return [];
  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60_000;
  const latest = now.getTime() + MAX_DAYS_AHEAD * 86_400_000;
  const slots: Date[] = [];
  for (let start = OPEN_FROM; start + minutes <= OPEN_UNTIL; start += SLOT_STEP) {
    const instant = torontoTime(date, start);
    if (instant.getTime() >= earliest && instant.getTime() <= latest) slots.push(instant);
  }
  return slots;
}

export type Interval = { start: number; end: number }; // epoch ms

export const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;

// Is this exact start an open slot for the service, given what's taken?
export function isOpenSlot(start: Date, minutes: number, busy: Interval[], now = new Date()) {
  const date = torontoDate(start);
  const matches = candidateSlots(date, minutes, now).some((slot) => slot.getTime() === start.getTime());
  const interval = { start: start.getTime(), end: start.getTime() + minutes * 60_000 };
  return matches && !busy.some((taken) => overlaps(taken, interval));
}

export const formatUsd = (amount: number) => (amount ? `US$${amount.toLocaleString("en-US")}` : "Free");

// "Wed, Jan 6, 2027, 2:00 PM EST" in Toronto time, for emails.
export const formatTorontoTime = (instant: Date) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: BOOKING_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(instant);
