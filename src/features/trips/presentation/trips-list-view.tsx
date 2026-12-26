import Link from "next/link";
import type { ReactNode } from "react";
import type { TripSummary } from "@/types/trip";
import styles from "./trip-page.module.css";

export function TripsListShell({ logout, children }: { logout: ReactNode; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <header className={`${styles.header} ${styles.stickyHeader}`}>
          <p className={styles.brand}>Trip Diary</p>
          {logout}
        </header>
        <h1>내 여행</h1>
        {children}
      </div>
    </main>
  );
}

type ListProps =
  | { status: "loading" }
  | { status: "error"; onRetry: () => void }
  | { status: "ready"; trips: TripSummary[]; notice: string | null; onCreate: () => void };

export function TripsListView(state: ListProps) {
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
          onClick={state.onRetry}
        >
          다시 시도
        </button>
      </div>
    );
  }

  const createLink = (
    <Link href="/trips/new" prefetch={false} className={styles.createTrip} onNavigate={(event) => {
      event.preventDefault();
      state.onCreate();
    }}>
      새 여행 만들기
    </Link>
  );
  const deletionNotice = state.notice && (
    <p className={styles.result} role="status">
      {state.notice}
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
