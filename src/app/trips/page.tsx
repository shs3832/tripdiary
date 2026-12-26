import type { Metadata } from "next";
import { LogoutButton } from "@/features/trips/core/logout-button";
import { TripSession } from "@/features/trips/core/trip-session";
import { TripsList } from "./trips-list";
import styles from "@/features/trips/presentation/trip-page.module.css";

export const metadata: Metadata = {
  title: "내 여행 | Trip Diary",
};

export default function TripsPage() {
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <TripSession>
          <header className={`${styles.header} ${styles.stickyHeader}`}>
            <p className={styles.brand}>Trip Diary</p>
            <LogoutButton />
          </header>
          <h1>내 여행</h1>
          <TripsList />
        </TripSession>
      </div>
    </main>
  );
}
