import { queryOptions } from "@tanstack/react-query";
import { listTrips } from "./trips-api";

export const tripsQuery = queryOptions({
  queryKey: ["trips"],
  queryFn: ({ signal }) => listTrips(signal),
  retry: false,
  networkMode: "always",
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});
