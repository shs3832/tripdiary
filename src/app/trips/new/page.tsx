import type { Metadata } from "next";
import { TripCreate } from "@/features/trips/core/trip-create";

export const metadata: Metadata = {
  title: "새 여행 만들기 | Trip Diary",
};

export default function NewTripPage() {
  return <TripCreate />;
}
