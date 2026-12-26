"use client";

import { QueryClient, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { clearTripDeletionResult, readTripDeletionResult } from "../data/trip-deletion-result";
import { tripsQuery } from "../data/trips-query";
import { TripsListShell, TripsListView } from "../presentation/trips-list-view";
import { LogoutButton } from "./logout-button";
import { TripSession, useLeaveTripSession } from "./trip-session";

export function TripsList() {
  return (
    <TripSession>
      <TripsListShell logout={<LogoutButton />}>
        <TripResults />
      </TripsListShell>
    </TripSession>
  );
}

function TripResults() {
  const leave = useLeaveTripSession();
  const [client] = useState(() => new QueryClient());
  const { data, isFetching, isError, refetch } = useQuery(tripsQuery, client);
  const [result, setResult] = useState(readTripDeletionResult);

  useEffect(() => {
    if (data === null) leave();
    else if (data && result) clearTripDeletionResult();
  }, [data, leave, result]);

  useEffect(() => {
    function refreshAfterBack(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setResult(readTripDeletionResult());
      void refetch();
    }
    window.addEventListener("pageshow", refreshAfterBack);
    return () => window.removeEventListener("pageshow", refreshAfterBack);
  }, [refetch]);

  if (isFetching || data === null) return <TripsListView status="loading" />;
  if (isError || !data) return <TripsListView status="error" onRetry={() => void refetch()} />;

  const notice = result === "deleted" ? "여행을 삭제했어요." : result === "unavailable" ? "해당 여행을 더 이상 열 수 없어요." : null;
  // Enter a new document so browser Back goes through the form's beforeunload guard.
  return <TripsListView status="ready" trips={data} notice={notice} onCreate={() => window.location.assign("/trips/new")} />;
}
