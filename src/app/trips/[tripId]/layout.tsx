import type { ReactNode } from "react";
import { TripSession } from "@/features/trips/core/trip-session";
import { WorkspaceProvider } from "@/features/trips/core/workspace-provider";

export default async function WorkspaceLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  return (
    <TripSession key={tripId}>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </TripSession>
  );
}
