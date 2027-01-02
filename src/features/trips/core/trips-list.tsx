"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { clearTripDeletionResult, readTripDeletionResult } from "../data/trip-deletion-result";
import { tripsQuery } from "../data/trips-query";
import { TripsListShell, TripsListView } from "../presentation/trips-list-view";
import { LogoutButton } from "./logout-button";
import { useTripSession } from "./trip-session";

export function TripsList() {
  return (
    <TripsListShell logout={<LogoutButton />}>
      <TripResults />
    </TripsListShell>
  );
}

function TripResults() {
  const { leave, restoreCount } = useTripSession();
  const { data, isFetching, isError, refetch } = useQuery(tripsQuery);
  const lastRestore = useRef(restoreCount);
  const [result, setResult] = useState(readTripDeletionResult);

  useEffect(() => {
    if (data === null) leave();
    else if (data && result) clearTripDeletionResult();
  }, [data, leave, result]);

  useEffect(() => {
    if (lastRestore.current === restoreCount) return;
    lastRestore.current = restoreCount;
    const nextResult = readTripDeletionResult();
    void refetch().then(() => setResult(nextResult));
  }, [refetch, restoreCount]);

  if (data === null || (data === undefined && !isError)) return <TripsListView status="loading" />;
  if (data === undefined) return <TripsListView status="error" onRetry={() => void refetch()} />;

  const notice = result === "deleted" ? "여행을 삭제했습니다." : result === "unavailable" ? "해당 여행을 더 이상 열 수 없습니다." : null;
  // Enter a new document so browser Back goes through the form's beforeunload guard.
  return <TripsListView status="ready" trips={data} notice={notice}
    refreshing={isFetching}
    onRetry={isError && !isFetching ? () => void refetch() : undefined}
    onCreate={() => window.location.assign("/trips/new")} />;
}
