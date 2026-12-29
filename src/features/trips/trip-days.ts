import type { TripSummary } from "@/types/trip";

const dayMs = 86_400_000;
const dayLabel = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "UTC" });
const weekdays = {
  short: new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "UTC" }),
  long: new Intl.DateTimeFormat("ko-KR", { weekday: "long", timeZone: "UTC" }),
};

export const daysPerPage = 14;

export type TripDays = { start: number; count: number };

export function formatTripWeekday(date: string, format: keyof typeof weekdays) {
  return weekdays[format].format(Date.parse(`${date}T00:00:00Z`));
}

export function tripDays({ startDate, endDate }: Pick<TripSummary, "startDate" | "endDate">): TripDays | null {
  if (!startDate || !endDate) return null;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return { start, count: (end - start) / dayMs + 1 };
}

export function tripDayNumber(period: TripDays, date: string): number | null {
  const number = (Date.parse(`${date}T00:00:00Z`) - period.start) / dayMs + 1;
  return number >= 1 && number <= period.count ? number : null;
}

export function tripCardDayLabel(trip: Pick<TripSummary, "startDate" | "endDate">, date: string | null) {
  if (!date) return "날짜 미정";
  const period = tripDays(trip);
  const number = period ? tripDayNumber(period, date) : null;
  return number === null ? date : `DAY ${number} · ${dayLabel.format(Date.parse(`${date}T00:00:00Z`))}`;
}

export function tripDayPage(period: TripDays, page: number) {
  const startIndex = page * daysPerPage;
  return Array.from({ length: Math.min(daysPerPage, period.count - startIndex) }, (_, index) => {
    const dayIndex = startIndex + index;
    const date = new Date(period.start + dayIndex * dayMs);
    return { date: date.toISOString().slice(0, 10), label: dayLabel.format(date), number: dayIndex + 1 };
  });
}
