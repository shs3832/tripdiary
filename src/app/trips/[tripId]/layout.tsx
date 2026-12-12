import type { ReactNode } from "react";
import { WorkspaceProvider } from "./workspace-provider";

export default async function WorkspaceLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  return <WorkspaceProvider key={tripId}>{children}</WorkspaceProvider>;
}
