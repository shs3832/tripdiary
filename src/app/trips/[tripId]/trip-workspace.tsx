"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoutButton } from "../logout-button";
import styles from "../page.module.css";
import { formatTripPeriod, isTripSummary, type TripSummary } from "../trip-summary";

type Note = { id: string; title: string; scheduledDate: string | null };
type WorkspaceState =
  | { status: "loading" | "error" | "missing" }
  | { status: "ready"; trip: TripSummary; notes: Note[] };

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const note = value as Partial<Note>;
  return typeof note.id === "string" && typeof note.title === "string" &&
    (note.scheduledDate === null || typeof note.scheduledDate === "string");
}

export function TripWorkspace({ tripId }: { tripId: string }) {
  const [state, setState] = useState<WorkspaceState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    function reload() {
      setState({ status: "loading" });
      setAttempt((previous) => previous + 1);
    }

    function refreshAfterBack(event: PageTransitionEvent) {
      if (event.persisted) reload();
    }

    async function loadWorkspace() {
      try {
        const response = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
          cache: "no-store", signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          window.location.replace("/login");
          return;
        }
        if (response.status === 404) {
          setState({ status: "missing" });
          return;
        }
        if (!response.ok) throw new Error("Could not load workspace");

        const { data } = await response.json() as { data?: { trip?: unknown; cards?: unknown } };
        if (!isTripSummary(data?.trip) || data.trip.id !== tripId ||
            !Array.isArray(data.cards) || !data.cards.every(isNote)) {
          throw new Error("Unexpected workspace response");
        }
        if (!controller.signal.aborted) {
          setState({ status: "ready", trip: data.trip, notes: data.cards.filter((note) => note.scheduledDate === null) });
        }
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      }
    }

    void loadWorkspace();
    window.addEventListener("pageshow", refreshAfterBack);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", refreshAfterBack);
    };
  }, [attempt, tripId]);

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <Link href="/trips" className={styles.backToTrips}>← 내 여행</Link>
          {state.status === "ready" && <LogoutButton />}
        </header>
        <h1>{state.status === "ready" ? state.trip.title : "여행 노트"}</h1>
        {state.status === "loading" && <p className={styles.message} role="status">여행을 불러오는 중…</p>}
        {state.status === "missing" && <p className={styles.message} role="alert">여행을 찾을 수 없어요.</p>}
        {state.status === "error" && (
          <div className={styles.message}>
            <p role="alert">여행을 불러오지 못했어요.</p>
            <button type="button" className={styles.retry} onClick={() => {
              setState({ status: "loading" });
              setAttempt((previous) => previous + 1);
            }}>다시 시도</button>
          </div>
        )}
        {state.status === "ready" && (
          <>
            <p className={styles.tripDetails}>
              {state.trip.destination && <>{state.trip.destination} · </>}
              {formatTripPeriod(state.trip.startDate, state.trip.endDate)}
            </p>
            <section className={styles.notes} aria-labelledby="trip-notes-title">
              <h2 id="trip-notes-title">여행 노트</h2>
              {state.notes.length ? (
                <ul className={styles.list}>
                  {state.notes.map((note) => <li className={styles.card} key={note.id}>{note.title}</li>)}
                </ul>
              ) : <p>아직 작성한 여행 노트가 없어요.</p>}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
