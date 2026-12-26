import type { QueryClient } from "@tanstack/react-query";
import type { TripSettingsPatch, TripSummary, Workspace } from "@/types/trip";
import { previewTripPeriod, saveTripSettings, WorkspaceRequestError } from "../data/workspace-api";
import { workspaceQuery } from "../data/workspace-query";

export function matchesChanges(trip: TripSummary, changes: TripSettingsPatch) {
  return (changes.title === undefined || changes.title === trip.title) &&
    (changes.destination === undefined || changes.destination === trip.destination) &&
    (changes.startDate === undefined || (changes.startDate === trip.startDate && changes.endDate === trip.endDate));
}

type SaveResult =
  | { kind: "confirm"; count: number }
  | { kind: "saved"; workspace: Workspace }
  | { kind: "conflict" }
  | { kind: "unknown" }
  | { kind: "error"; status: number | null };

// Only the caller decides how to present confirmation and recovery for its entry point.
export async function submitTripChanges(
  client: QueryClient, tripId: string, version: string, changes: TripSettingsPatch, confirmedCount?: number,
): Promise<SaveResult> {
  let attempted = false;
  try {
    if (changes.startDate !== undefined && confirmedCount === undefined) {
      const { startDate, endDate } = changes;
      const dates = startDate === null ? { startDate: null, endDate: null } : { startDate, endDate };
      const preview = await previewTripPeriod(tripId, dates);
      if (preview.version !== version) return { kind: "conflict" };
      if (preview.unassignmentCount > 0) return { kind: "confirm", count: preview.unassignmentCount };
    }

    const { queryKey } = workspaceQuery(tripId);
    await client.cancelQueries({ queryKey, exact: true });
    attempted = true;
    const workspace = await saveTripSettings(tripId, changes, version, confirmedCount);
    if (!matchesChanges(workspace.trip, changes)) return { kind: "unknown" };
    client.setQueryData(queryKey, workspace);
    return { kind: "saved", workspace };
  } catch (error) {
    const status = error instanceof WorkspaceRequestError ? error.status : null;
    if (status === 409) return { kind: "conflict" };
    if (attempted && status !== 400 && status !== 401 && status !== 403 && status !== 404) {
      return { kind: "unknown" };
    }
    return { kind: "error", status };
  }
}
