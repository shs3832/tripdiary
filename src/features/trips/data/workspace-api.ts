import type { CardEditInput, CardLink, TripCard, TripDates, TripSettingsPatch, Workspace } from "@/types/trip";
import { isTripSummary } from "../trip-summary";

const requestTimeout = 15_000;

export class WorkspaceRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
    readonly fields?: Record<string, unknown>,
  ) {
    super("Workspace request failed");
  }
}

export function workspacePath(tripId: string) {
  return `/trips/${encodeURIComponent(tripId)}`;
}

function isOptionalText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isCardLink(value: unknown): value is CardLink {
  if (!value || typeof value !== "object") return false;
  const link = value as Partial<CardLink>;
  return typeof link.id === "string" && typeof link.url === "string" && isOptionalText(link.label);
}

function isCard(value: unknown): value is TripCard {
  if (!value || typeof value !== "object") return false;
  const card = value as Partial<TripCard>;
  return typeof card.id === "string" && typeof card.title === "string" &&
    isOptionalText(card.content) && isOptionalText(card.scheduledDate) &&
    Array.isArray(card.links) && card.links.every(isCardLink);
}

async function readData(response: Response): Promise<unknown> {
  if (!response.ok) {
    const error = await response.json().catch(() => null) as {
      code?: string; fieldErrors?: Record<string, unknown>;
    } | null;
    throw new WorkspaceRequestError(response.status, error?.code, error?.fieldErrors);
  }

  const body = await response.json() as { data?: unknown } | null;
  return body?.data;
}

async function parseWorkspace(response: Response, tripId: string): Promise<Workspace> {
  const data = await readData(response) as { trip?: unknown; version?: unknown; cards?: unknown } | null;
  if (!isTripSummary(data?.trip) || data.trip.id !== tripId || typeof data.version !== "string" ||
      !Array.isArray(data.cards) || !data.cards.every(isCard)) {
    throw new Error("Unexpected workspace response");
  }
  return { trip: data.trip, version: data.version, cards: data.cards };
}

export async function previewTripPeriod(tripId: string, period: TripDates) {
  const response = await fetch(`/api${workspacePath(tripId)}/period-preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(period),
    signal: AbortSignal.timeout(requestTimeout),
  });
  const data = await readData(response) as { version?: unknown; unassignmentCount?: unknown } | null;
  if (typeof data?.version !== "string" || typeof data.unassignmentCount !== "number" ||
      !Number.isInteger(data.unassignmentCount) || data.unassignmentCount < 0) {
    throw new Error("Unexpected trip period preview response");
  }
  return { version: data.version, unassignmentCount: data.unassignmentCount };
}

export async function saveTripSettings(tripId: string, changes: TripSettingsPatch, version: string, confirmedUnassignmentCount?: number) {
  const response = await fetch(`/api${workspacePath(tripId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "Trip-Version": version },
    body: JSON.stringify({ ...changes, confirmedUnassignmentCount }),
    signal: AbortSignal.timeout(requestTimeout),
  });
  return parseWorkspace(response, tripId);
}

export async function deleteTrip(tripId: string, version: string) {
  const response = await fetch(`/api${workspacePath(tripId)}`, {
    method: "DELETE",
    headers: { "Trip-Version": version },
    signal: AbortSignal.timeout(requestTimeout),
  });
  if (response.status === 204) return;
  await readData(response);
  throw new Error("Unexpected trip deletion response");
}

export async function getWorkspace(tripId: string, signal: AbortSignal) {
  const response = await fetch(`/api${workspacePath(tripId)}`, {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(requestTimeout)]),
  });
  return parseWorkspace(response, tripId);
}

export async function createCard(tripId: string, request: { key: string; body: string }) {
  const response = await fetch(`/api${workspacePath(tripId)}/cards`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": request.key },
    body: request.body,
    signal: AbortSignal.timeout(requestTimeout),
  });

  const { status } = response;
  if (status !== 400 && status !== 403) return { status };

  const result = await response.json().catch(() => null) as { fieldErrors?: { title?: unknown } } | null;
  const titleError = result?.fieldErrors?.title;
  return { status, titleError: typeof titleError === "string" ? titleError : undefined };
}

type CardPlacementInput = { scheduledDate: string | null; beforeCardId?: string | null };

async function patchCard(
  tripId: string, cardId: string, version: string, input: CardEditInput | CardPlacementInput,
  endpoint: "" | "/placement",
) {
  const response = await fetch(`/api${workspacePath(tripId)}/cards/${encodeURIComponent(cardId)}${endpoint}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "Trip-Version": version },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(requestTimeout),
  });
  return parseWorkspace(response, tripId);
}

export function saveCard(tripId: string, cardId: string, version: string, input: CardEditInput) {
  return patchCard(tripId, cardId, version, input, "");
}

export async function deleteCard(tripId: string, cardId: string, version: string) {
  const response = await fetch(`/api${workspacePath(tripId)}/cards/${encodeURIComponent(cardId)}`, {
    method: "DELETE",
    headers: { "Trip-Version": version },
    signal: AbortSignal.timeout(requestTimeout),
  });
  const workspace = await parseWorkspace(response, tripId);
  if (workspace.cards.some((card) => card.id === cardId)) {
    throw new Error("Deleted card is still in the response");
  }
  return workspace;
}

export function placeCard(
  tripId: string, cardId: string, version: string, scheduledDate: string | null, beforeCardId?: string | null,
) {
  return patchCard(tripId, cardId, version, { scheduledDate, beforeCardId }, "/placement");
}
