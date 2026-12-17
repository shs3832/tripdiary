"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { TripCard } from "@/types/trip";
import { workspacePath, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { QuickCardForm } from "../presentation/quick-card-form";
import { TripSchedule } from "../presentation/trip-schedule";
import { TripWorkspaceView } from "../presentation/trip-workspace-view";
import { tripDays } from "../trip-days";
import type { WorkspaceTab } from "../workspace-types";
import { LogoutButton } from "./logout-button";
import { PlacementDialog } from "./placement-dialog";
import { useQuickCard } from "./use-quick-card";
import { useWorkspaceUi } from "./workspace-provider";

export function TripWorkspace({ tripId }: { tripId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery(workspaceQuery(tripId));
  const clearQuickTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const setEditorFromNotes = useWorkspaceUi((state) => state.setEditorFromNotes);
  const [tab, setTab] = useState<WorkspaceTab>("notes");
  const [placement, setPlacement] = useState<TripCard | null>(null);
  const [placementToast, setPlacementToast] = useState<number | null>(null);
  const [needsTripPeriod, setNeedsTripPeriod] = useState(false);
  const notesTab = useRef<HTMLButtonElement>(null);
  const scheduleTab = useRef<HTMLButtonElement>(null);
  const placementTrigger = useRef<HTMLElement | null>(null);
  const quickCard = useQuickCard({
    tripId,
    placementOpen: placement !== null,
    onSaveStart: () => setPlacementToast(null),
  });
  const { tripMissing, canOpenEditor, canPlace, hasRequestInFlight } = quickCard;

  const responseStatus = query.error instanceof WorkspaceRequestError ? query.error.status : null;
  const missing = tripMissing || responseStatus === 404;
  const workspace = missing ? null : query.data ?? null;
  const period = workspace ? tripDays(workspace.trip) : null;
  const notes = workspace?.cards.filter((card) => card.scheduledDate === null) ?? [];
  useEffect(() => {
    if (!query.data && responseStatus === 401) window.location.replace("/login");
  }, [query.data, responseStatus]);

  useEffect(() => {
    function refreshAfterBack(event: PageTransitionEvent) {
      if (event.persisted && !hasRequestInFlight()) {
        void reloadWorkspace(queryClient, tripId).catch((error: unknown) => {
          if (error instanceof WorkspaceRequestError && error.status === 401) window.location.replace("/login");
        });
      }
    }

    window.addEventListener("pageshow", refreshAfterBack);
    return () => window.removeEventListener("pageshow", refreshAfterBack);
  }, [queryClient, tripId, hasRequestInFlight]);

  useEffect(() => {
    if (placementToast === null) return;
    notesTab.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => setPlacementToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [placementToast]);

  function switchView(event: KeyboardEvent<HTMLButtonElement>) {
    let next: WorkspaceTab;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = tab === "notes" ? "schedule" : "notes";
    else if (event.key === "Home") next = "notes";
    else if (event.key === "End") next = "schedule";
    else return;
    event.preventDefault();
    setTab(next);
    (next === "notes" ? notesTab : scheduleTab).current?.focus();
  }

  function openPlacement(card: TripCard, trigger: HTMLElement) {
    if (!workspace || !canPlace || hasRequestInFlight()) return;
    if (!period) {
      setNeedsTripPeriod(true);
      return;
    }
    placementTrigger.current = trigger;
    setNeedsTripPeriod(false);
    setPlacementToast(null);
    setPlacement(card);
  }

  function closePlacement() {
    setPlacement(null);
    const trigger = placementTrigger.current;
    placementTrigger.current = null;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    else notesTab.current?.focus({ preventScroll: true });
  }

  function finishPlacement(dayNumber: number) {
    setPlacement(null);
    setPlacementToast(dayNumber);
    setTab("notes");
    placementTrigger.current = null;
  }

  function clearWorkspace() {
    clearQuickTitle("");
    queryClient.clear();
  }

  return (
    <TripWorkspaceView
      trip={workspace?.trip ?? null}
      tripHref={workspacePath(tripId)}
      notes={notes}
      load={{
        missing,
        loading: !workspace && query.isFetching,
        error: !workspace && !missing && responseStatus !== 401 && query.isError && !query.isFetching,
        retry: () => void query.refetch(),
      }}
      tabs={{ selected: tab, onChange: setTab, onKeyDown: switchView }}
      notesTabRef={notesTab}
      scheduleTabRef={scheduleTab}
      actions={{ canOpenEditor, canPlace, onOpenEditor: setEditorFromNotes, onPlace: openPlacement }}
      needsTripPeriod={needsTripPeriod && !period}
      placementToast={placementToast}
      cardAdded={quickCard.added}
      quickCardForm={<QuickCardForm {...quickCard.form} />}
      logout={workspace && <LogoutButton onSignedOut={clearWorkspace} />}
      schedule={workspace && <TripSchedule period={period} cards={workspace.cards} />}
      placementDialog={workspace && placement && (
        <PlacementDialog
          key={placement.id}
          card={placement}
          workspace={workspace}
          onClose={closePlacement}
          onPlaced={finishPlacement}
        />
      )}
    />
  );
}
