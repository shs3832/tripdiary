import type { Metadata } from "next";
import { TripsList } from "@/features/trips/core/trips-list";

export const metadata: Metadata = {
  title: "내 여행 | Trip Diary",
};

export default function TripsPage() {
  return <TripsList />;
}
