export type TripSummary = {
  id: string;
  title: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
};

export function isTripSummary(value: unknown): value is TripSummary {
  if (typeof value !== "object" || value === null) return false;

  const trip = value as Record<string, unknown>;
  return (
    typeof trip.id === "string" &&
    typeof trip.title === "string" &&
    [trip.destination, trip.startDate, trip.endDate].every(
      (field) => field === null || typeof field === "string",
    )
  );
}

export function formatTripPeriod(startDate: string | null, endDate: string | null) {
  if (!startDate || !endDate) return "날짜 미정";

  const start = startDate.replaceAll("-", ".");
  return startDate === endDate ? start : `${start} ~ ${endDate.replaceAll("-", ".")}`;
}
