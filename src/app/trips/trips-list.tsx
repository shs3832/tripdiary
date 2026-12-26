"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLeaveTripSession } from "@/features/trips/core/trip-session";
import { consumeTripDeletionResult, type TripDeletionResult } from "@/features/trips/data/trip-deletion-result";
import styles from "@/features/trips/presentation/trip-page.module.css";
import { isTripSummary } from "@/features/trips/trip-summary";
import type { TripSummary } from "@/types/trip";

type TripsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; trips: TripSummary[]; deletionResult: TripDeletionResult | null };

export function TripsList() {
  const leave = useLeaveTripSession();
  const [state, setState] = useState<TripsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTrips() {
      try {
        const response = await fetch("/api/trips", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;
        if (response.status === 401) {
          leave();
          return;
        }
        if (!response.ok) throw new Error("Could not load trips");

        const result = (await response.json()) as { data?: unknown };
        if (!Array.isArray(result?.data) || !result.data.every(isTripSummary)) {
          throw new Error("Unexpected trips response");
        }

        if (!controller.signal.aborted) {
          setState({ status: "ready", trips: result.data, deletionResult: consumeTripDeletionResult() });
        }
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      }
    }

    function refreshAfterBack(event: PageTransitionEvent) {
      if (event.persisted) {
        setState({ status: "loading" });
        setAttempt((previous) => previous + 1);
      }
    }

    void loadTrips();
    window.addEventListener("pageshow", refreshAfterBack);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", refreshAfterBack);
    };
  }, [attempt, leave]);

  if (state.status === "loading") {
    return <p className={styles.message} role="status">여행을 불러오는 중…</p>;
  }

  if (state.status === "error") {
    return (
      <div className={styles.message}>
        <p role="alert">여행 목록을 불러오지 못했어요.</p>
        <button
          type="button"
          className={styles.retry}
          onClick={() => {
            setState({ status: "loading" });
            setAttempt((previous) => previous + 1);
          }}
        >
          다시 시도
        </button>
      </div>
    );
  }

  const createLink = (
    <Link href="/trips/new" prefetch={false} className={styles.createTrip} onNavigate={(event) => {
      event.preventDefault();
      window.location.assign("/trips/new");
    }}>
      새 여행 만들기
    </Link>
  );
  const deletionNotice = state.deletionResult && (
    <p className={styles.result} role="status">
      {state.deletionResult === "deleted" ? "여행을 삭제했어요." : "해당 여행을 더 이상 열 수 없어요."}
    </p>
  );

  if (state.trips.length === 0) {
    return (
      <>
        {deletionNotice}
        <div className={`${styles.message} ${styles.empty}`}>
          <p>아직 만든 여행이 없어요.</p>
          {createLink}
        </div>
      </>
    );
  }

  return (
    <>
      {deletionNotice}
      <div className={styles.listAction}>
        {createLink}
      </div>
      <ul className={styles.list} role="list">
        {state.trips.map((trip) => (
          <li key={trip.id}>
            <Link href={`/trips/${encodeURIComponent(trip.id)}`} className={`${styles.card} ${styles.tripLink}`}
              aria-label={trip.title}>
              <h2>{trip.title}</h2>
              {trip.destination && <p>{trip.destination}</p>}
              <p>
                {trip.startDate && trip.endDate ? (
                  <>
                    <time dateTime={trip.startDate}>{trip.startDate.replaceAll("-", ".")}</time>
                    {trip.endDate !== trip.startDate && (
                      <>
                        {" ~ "}
                        <time dateTime={trip.endDate}>{trip.endDate.replaceAll("-", ".")}</time>
                      </>
                    )}
                  </>
                ) : "날짜 미정"}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
