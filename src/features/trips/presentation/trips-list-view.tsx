import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PaperButton, PaperButtonLink, PaperButtonIcon, PaperSpinner } from "@/components/paper-button";
import { PaperIllustration } from "@/components/paper-illustration";
import { PaperPageState } from "@/components/paper-page-state";
import { PaperWordmark } from "@/components/paper-wordmark";
import type { TripSummary } from "@/types/trip";
import styles from "./trips-list.module.css";

export function TripsListLoading() {
  return <PaperPageState loading loadingIndicator="spinner" message="내 여행을 불러오는 중입니다." />;
}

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
  | { status: "ready"; trips: TripSummary[]; notice: string | null; refreshing: boolean; onCreate: () => void; onRetry?: () => void };

export function TripsListView(state: ListProps) {
  if (state.status === "loading") {
    return (
      <>
        <h1 className={styles.title}>내 여행</h1>
        <TripsListLoading />
      </>
    );
  }

  if (state.status === "error") {
    return (
      <>
        <h1 className={styles.title}>내 여행</h1>
        <PaperPageState message="여행 목록을 불러오지 못했습니다.">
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
      <span>새 여행<span className={styles.desktopCreateLabel}> 만들기</span></span>
    </PaperButtonLink>
  );
  const notices = (
    <>
      {state.notice && <p className={styles.notice} role="status">{state.notice}</p>}
      {state.onRetry && (
        <div className={styles.notice}>
          <span role="status">여행 목록을 새로고침하지 못했습니다.</span>{" "}
          <PaperButton onClick={state.onRetry}>다시 시도</PaperButton>
        </div>
      )}
    </>
  );

  if (!featuredTrip) {
    return (
      <>
        {notices}
        <h1 className={styles.emptyPageTitle}>내 여행</h1>
        <TripsRefreshStatus refreshing={state.refreshing} />
        <div className={styles.empty}>
          <h2 className={styles.emptyTitle}>아직 만든 여행이 없습니다.</h2>
          <PaperIllustration name="no-trips" />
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
      <div className={styles.tripRegion}>
        <div className={styles.tripLayout} inert={state.refreshing}>
          <TripCard trip={featuredTrip} featured />
          {remainingTrips.length > 0 && (
            <section aria-labelledby="other-trips">
              <h2 className={styles.otherTripsTitle} id="other-trips">다른 여행</h2>
              <ul className={styles.tripList} role="list">
                {remainingTrips.map((trip) => (
                  <li key={trip.id}><TripCard trip={trip} /></li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className={state.refreshing ? styles.refreshOverlay : undefined}>
          <TripsRefreshStatus refreshing={state.refreshing} />
        </div>
      </div>
    </>
  );
}

function TripsRefreshStatus({ refreshing }: { refreshing: boolean }) {
  return (
    <p className={refreshing ? styles.refreshStatus : "visually-hidden"} role="status">
      {refreshing && <><PaperSpinner />갱신 중…</>}
    </p>
  );
}

function TripCard({ trip, featured = false }: { trip: TripSummary; featured?: boolean }) {
  const Title = featured ? "h2" : "h3";
  return (
    <Link
      href={`/trips/${encodeURIComponent(trip.id)}`}
      className={featured ? `${styles.tripCard} ${styles.featured}` : styles.tripCard}
      aria-label={trip.title}
    >
      <span className={styles.cover}>
        <Image src="/paper/clay-diary.png" alt="" width={120} height={120} />
        {featured && trip.destination && (
          <span className={styles.coverDestination}>
            <span className={styles.pin} aria-hidden="true" />
            {trip.destination}
          </span>
        )}
      </span>
      <div className={styles.tripInfo}>
        <Title>{trip.title}</Title>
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
