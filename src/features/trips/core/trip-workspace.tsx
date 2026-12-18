"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { TripCard, Workspace } from "@/types/trip";
import { workspacePath, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { QuickCardForm } from "../presentation/quick-card-form";
import { TripSchedule } from "../presentation/trip-schedule";
import { TripWorkspaceView } from "../presentation/trip-workspace-view";
import { tripDays } from "../trip-days";
import type { WorkspaceTab } from "../workspace-types";
import { LogoutButton } from "./logout-button";
import { PlacementDialog } from "./placement-dialog";
import { PlacementPeriodSetup } from "./placement-period-setup";
import { useQuickCard } from "./use-quick-card";
import { useWorkspaceUi } from "./workspace-provider";

type PlacementFlow =
  | { step: "period"; cardId: string; version: string }
  | { step: "date"; card: TripCard };

export function TripWorkspace({ tripId }: { tripId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery(workspaceQuery(tripId));
  const clearQuickTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const setEditorFromNotes = useWorkspaceUi((state) => state.setEditorFromNotes);
  const [tab, setTab] = useState<WorkspaceTab>("notes");
  const [placement, setPlacement] = useState<PlacementFlow | null>(null);
  const [placementToast, setPlacementToast] = useState<number | null>(null);
  const [placementNotice, setPlacementNotice] = useState<string | null>(null);
  const notesTab = useRef<HTMLButtonElement>(null);
  const scheduleTab = useRef<HTMLButtonElement>(null);
  const placementTrigger = useRef<HTMLElement | null>(null);
  const quickCard = useQuickCard({
    tripId,
    placementOpen: placement !== null,
    onSaveStart: () => setPlacementToast(null),
  });
  const { tripMissing, canOpenEditor, canPlace, hasRequestInFlight } = quickCard;
  const choosingPeriod = placement?.step === "period";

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
      if (event.persisted && !choosingPeriod && !hasRequestInFlight()) {
        void reloadWorkspace(queryClient, tripId).catch((error: unknown) => {
          if (error instanceof WorkspaceRequestError && error.status === 401) window.location.replace("/login");
        });
      }
    }

    window.addEventListener("pageshow", refreshAfterBack);
    return () => window.removeEventListener("pageshow", refreshAfterBack);
  }, [queryClient, tripId, hasRequestInFlight, choosingPeriod]);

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
    if (!workspace || placement || !canPlace || hasRequestInFlight()) return;
    placementTrigger.current = trigger;
    setPlacementNotice(null);
    setPlacementToast(null);
    setPlacement(period ? { step: "date", card } : { step: "period", cardId: card.id, version: workspace.version });
  }

  function closePlacement() {
    setPlacement(null);
    const trigger = placementTrigger.current;
    placementTrigger.current = null;
    window.requestAnimationFrame(() => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else notesTab.current?.focus({ preventScroll: true });
    });
  }

  function resumePlacement(latest: Workspace) {
    if (placement?.step !== "period") return;
    const card = latest.cards.find((card) => card.id === placement.cardId && card.scheduledDate === null);
    if (!card || !tripDays(latest.trip)) {
      setPlacementNotice("배치할 카드나 여행 기간이 바뀌었어요. 여행 노트에서 다시 확인해 주세요.");
      closePlacement();
      return;
    }
    setPlacement({ step: "date", card });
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
    <>
      <TripWorkspaceView
        hidden={choosingPeriod}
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
        placementNotice={placementNotice}
        placementToast={placementToast}
        cardAdded={quickCard.added}
        quickCardForm={<QuickCardForm {...quickCard.form} />}
        logout={workspace && <LogoutButton onSignedOut={clearWorkspace} />}
        schedule={workspace && <TripSchedule period={period} cards={workspace.cards} />}
        placementDialog={workspace && period && placement?.step === "date" && (
          <PlacementDialog
            key={placement.card.id}
            card={placement.card}
            workspace={workspace}
            onClose={closePlacement}
            onPlaced={finishPlacement}
          />
        )}
      />
      {placement?.step === "period" && (
        <PlacementPeriodSetup
          tripId={tripId}
          cardId={placement.cardId}
          initialVersion={placement.version}
          onCancel={closePlacement}
          onResume={resumePlacement}
        />
      )}
    </>
  );
}
