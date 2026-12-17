import type { Metadata } from "next";
import { TripWorkspace } from "@/features/trips/core/trip-workspace";

export const metadata: Metadata = {
  title: "여행 노트 | Trip Diary",
};

export default async function TripPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  return <TripWorkspace key={tripId} tripId={tripId} />;
}
