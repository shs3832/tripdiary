import type { TripFieldErrors, TripSummary } from "@/types/trip";
import { isTripSummary } from "../trip-summary";

export async function listTrips(signal: AbortSignal): Promise<TripSummary[] | null> {
  const response = await fetch("/api/trips", {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Could not load trips");
  const result = (await response.json()) as { data?: unknown };
  if (!Array.isArray(result?.data) || !result.data.every(isTripSummary)) {
    throw new Error("Unexpected trips response");
  }
  return result.data;
}

function readFieldErrors(value: unknown): TripFieldErrors {
  if (!value || typeof value !== "object") return {};

  const fields = value as Record<string, unknown>;
  return {
    title: typeof fields.title === "string" ? fields.title : undefined,
    destination: typeof fields.destination === "string" ? fields.destination : undefined,
    startDate: typeof fields.startDate === "string" ? fields.startDate : undefined,
    endDate: typeof fields.endDate === "string" ? fields.endDate : undefined,
  };
}

export async function createTrip(request: { key: string; body: string }) {
  const response = await fetch("/api/trips", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": request.key },
    body: request.body,
    signal: AbortSignal.timeout(15_000),
  });

  if (response.status === 201) {
    const result = await response.json() as { data?: { id?: unknown } };
    const id = result?.data?.id;
    if (typeof id !== "string" || !id) throw new Error("Unexpected create trip response");
    return { status: response.status, id };
  }
  if (response.status === 400 || response.status === 403) {
    const result = await response.json().catch(() => null) as { fieldErrors?: unknown } | null;
    return { status: response.status, fields: readFieldErrors(result?.fieldErrors) };
  }
  if (response.status === 404) throw new Error("Unexpected create trip endpoint");
  return { status: response.status };
}
