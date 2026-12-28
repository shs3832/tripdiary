import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { TripSummary } from "@/types/trip";
import { listTrips } from "./trips-api";

export const tripsQuery = queryOptions({
  queryKey: ["trips"],
  queryFn: ({ signal }) => listTrips(signal),
  staleTime: 5 * 60 * 1000,
  gcTime: 5 * 60 * 1000,
  retry: false,
  networkMode: "always",
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export async function updateCachedTrips(client: QueryClient, update: (trips: TripSummary[]) => TripSummary[]) {
  const { queryKey } = tripsQuery;
  await client.cancelQueries({ queryKey, exact: true });
  client.setQueryData(queryKey, (trips) => trips ? update(trips) : trips);
}
