import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { isTripSummary, type TripSummary } from "../trip-summary";

export type CardLink = { id: string; url: string; label: string | null };
export type TripCard = {
  id: string;
  title: string;
  content: string | null;
  scheduledDate: string | null;
  links: CardLink[];
};
export type Workspace = { trip: TripSummary; version: string; cards: TripCard[] };

export const requestTimeout = 15_000;
export const signInMessage = "로그인 세션이 만료됐어요. 새 탭에서 로그인한 뒤 다시 시도해 주세요.";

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

async function parseWorkspace(response: Response, tripId: string): Promise<Workspace> {
  if (!response.ok) {
    const error = await response.json().catch(() => null) as {
      code?: string; fieldErrors?: Record<string, unknown>;
    } | null;
    throw new WorkspaceRequestError(response.status, error?.code, error?.fieldErrors);
  }

  const body = await response.json() as { data?: { trip?: unknown; version?: unknown; cards?: unknown } } | null;
  const data = body?.data;
  if (!isTripSummary(data?.trip) || data.trip.id !== tripId || typeof data.version !== "string" ||
      !Array.isArray(data.cards) || !data.cards.every(isCard)) {
    throw new Error("Unexpected workspace response");
  }
  return { trip: data.trip, version: data.version, cards: data.cards };
}

export function workspaceQuery(tripId: string) {
  return queryOptions({
    queryKey: ["trip-workspace", tripId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api${workspacePath(tripId)}`, {
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(requestTimeout)]),
      });
      return parseWorkspace(response, tripId);
    },
    staleTime: 30_000,
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: false,
  });
}

export async function reloadWorkspace(client: QueryClient, tripId: string) {
  const options = workspaceQuery(tripId);
  await client.cancelQueries({ queryKey: options.queryKey, exact: true });
  return client.fetchQuery({ ...options, staleTime: 0 });
}

export type CardEditInput = Pick<TripCard, "title" | "content" | "links">;

async function patchCard(
  tripId: string, cardId: string, version: string, input: CardEditInput | { scheduledDate: string },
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

export function placeCard(tripId: string, cardId: string, version: string, scheduledDate: string) {
  return patchCard(tripId, cardId, version, { scheduledDate }, "/placement");
}
