import type { ReactNode } from "react";
import { TripSession } from "@/features/trips/core/trip-session";

export default function TripsLayout({ children }: { children: ReactNode }) {
  return <TripSession>{children}</TripSession>;
}
