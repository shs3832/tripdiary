"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";

type TripSummary = {
  id: string;
  title: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
};

type TripsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; trips: TripSummary[] };

function isTripSummary(value: unknown): value is TripSummary {
  if (typeof value !== "object" || value === null) return false;

  const trip = value as Record<string, unknown>;
  return (
    typeof trip.id === "string" &&
    typeof trip.title === "string" &&
    [trip.destination, trip.startDate, trip.endDate].every(
      (field) => field === null || typeof field === "string",
    )
  );
}

export function TripsList() {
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
          window.location.replace("/login");
          return;
        }
        if (!response.ok) throw new Error("Could not load trips");

        const result = (await response.json()) as { data?: unknown };
        if (!Array.isArray(result?.data) || !result.data.every(isTripSummary)) {
          throw new Error("Unexpected trips response");
        }

        if (!controller.signal.aborted) {
          setState({ status: "ready", trips: result.data });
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
  }, [attempt]);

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

  if (state.trips.length === 0) {
    return <p className={styles.message}>아직 만든 여행이 없어요.</p>;
  }

  return (
    <ul className={styles.list} role="list">
      {state.trips.map((trip) => (
        <li className={styles.card} key={trip.id}>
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
        </li>
      ))}
    </ul>
  );
}
