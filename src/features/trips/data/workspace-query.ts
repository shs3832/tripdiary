import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { getWorkspace } from "./workspace-api";

export function workspaceQuery(tripId: string) {
  return queryOptions({
    queryKey: ["trip-workspace", tripId],
    queryFn: ({ signal }) => getWorkspace(tripId, signal),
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
