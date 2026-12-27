import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PaperButton, PaperButtonLink, PaperButtonIcon } from "@/components/paper-button";
import { PaperIllustration } from "@/components/paper-illustration";
import { PaperPageState } from "@/components/paper-page-state";
import { PaperWordmark } from "@/components/paper-wordmark";
import type { TripSummary } from "@/types/trip";
import styles from "./trips-list.module.css";

export function TripsListShell({ logout, children }: { logout: ReactNode; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <PaperWordmark />
          {logout}
        </div>
      </header>
      <div className={styles.content}>{children}</div>
    </main>
  );
}

type ListProps =
  | { status: "loading" }
  | { status: "error"; onRetry: () => void }
  | { status: "ready"; trips: TripSummary[]; notice: string | null; onCreate: () => void; onRetry?: () => void };

export function TripsListView(state: ListProps) {
  if (state.status === "loading") {
    return (
      <>
        <h1 className={styles.title}>내 여행</h1>
        <PaperPageState loading message="여행을 불러오는 중…" />
      </>
    );
  }

  if (state.status === "error") {
    return (
      <>
        <h1 className={styles.title}>내 여행</h1>
        <PaperPageState message="여행 목록을 불러오지 못했어요.">
          <PaperButton onClick={state.onRetry}>
            <PaperButtonIcon name="retry" />
            다시 시도
          </PaperButton>
        </PaperPageState>
      </>
    );
  }

  const [featuredTrip, ...remainingTrips] = state.trips;
  const createLink = (
    <PaperButtonLink
      href="/trips/new"
      prefetch={false}
      icon={<PaperButtonIcon name="plus" />}
      onNavigate={(event) => {
        event.preventDefault();
        state.onCreate();
      }}
    >
      <span>새 여행{featuredTrip ? <span className={styles.desktopCreateLabel}> 만들기</span> : " 만들기"}</span>
    </PaperButtonLink>
  );
  const notices = (
    <>
      {state.notice && <p className={styles.notice} role="status">{state.notice}</p>}
      {state.onRetry && (
        <div className={styles.notice}>
          <span role="status">여행 목록을 새로고침하지 못했어요.</span>{" "}
          <PaperButton onClick={state.onRetry}>다시 시도</PaperButton>
        </div>
      )}
    </>
  );

  if (!featuredTrip) {
    return (
      <>
        {notices}
        <div className={styles.empty}>
          <PaperIllustration name="no-trips" />
          <div className={styles.emptyCopy}>
            <h1>새 여행을 만들어 볼까요?</h1>
            <p>날짜는 나중에 정해도 괜찮아요.</p>
          </div>
          {createLink}
        </div>
      </>
    );
  }

  return (
    <>
      <div className={styles.headingRow}>
        <h1 className={styles.title}>내 여행</h1>
        {createLink}
      </div>
      {notices}
      <div className={styles.tripLayout}>
        <TripCard trip={featuredTrip} featured />
        {remainingTrips.length > 0 && (
          <ul className={styles.tripList} aria-label="다른 여행" role="list">
            {remainingTrips.map((trip) => (
              <li key={trip.id}><TripCard trip={trip} /></li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function TripCard({ trip, featured = false }: { trip: TripSummary; featured?: boolean }) {
  return (
    <Link
      href={`/trips/${encodeURIComponent(trip.id)}`}
      className={featured ? `${styles.tripCard} ${styles.featured}` : styles.tripCard}
      aria-label={trip.title}
    >
      <span className={styles.cover}>
        <Image src="/paper/clay-diary.png" alt="" width={120} height={120} />
      </span>
      <div className={styles.tripInfo}>
        <h2>{trip.title}</h2>
        {trip.destination && (
          <p className={styles.destination}>
            <span className={styles.pin} aria-hidden="true" />
            {trip.destination}
          </p>
        )}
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
      </div>
      <span className={styles.chevron} aria-hidden="true" />
    </Link>
  );
}
