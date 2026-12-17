import type { Metadata } from "next";
import { LogoutButton } from "@/features/trips/core/logout-button";
import { TripsList } from "./trips-list";
import styles from "@/features/trips/presentation/trip-page.module.css";

export const metadata: Metadata = {
  title: "내 여행 | Trip Diary",
};

export default function TripsPage() {
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <div>
            <p className={styles.brand}>Trip Diary</p>
            <h1>내 여행</h1>
          </div>
          <LogoutButton />
        </header>
        <TripsList />
      </div>
    </main>
  );
}
