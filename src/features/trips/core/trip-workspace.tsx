"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { TripCard, TripPeriod, Workspace } from "@/types/trip";
import { workspacePath, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { QuickCardForm } from "../presentation/quick-card-form";
import { ReturnCardFeedback, TripSchedule } from "../presentation/trip-schedule";
import { TripWorkspaceView } from "../presentation/trip-workspace-view";
import { daysPerPage, tripDayNumber, tripDays } from "../trip-days";
import type { ScheduleFocus, WorkspaceTab } from "../workspace-types";
import { LogoutButton } from "./logout-button";
import { PlacementDialog } from "./placement-dialog";
import { TripPeriodSetup } from "./trip-period-setup";
import { useQuickCard } from "./use-quick-card";
import { useReturnCardToNotes } from "./use-return-card-to-notes";
import { useWorkspaceUi } from "./workspace-provider";

type PeriodEntry = { from: "schedule"; initialPeriod?: TripPeriod } | { from: "card"; cardId: string };

type WorkspaceFlow =
  | { step: "period"; entry: PeriodEntry; version: string }
  | { step: "date"; card: TripCard; workspace: Workspace };

export function TripWorkspace({ tripId }: { tripId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery(workspaceQuery(tripId));
  const clearQuickTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const setEditorFromNotes = useWorkspaceUi((state) => state.setEditorFromNotes);
  const [tab, setTab] = useState<WorkspaceTab>("notes");
  const [flow, setFlow] = useState<WorkspaceFlow | null>(null);
  const [placementToast, setPlacementToast] = useState<string | null>(null);
  const [placementNotice, setPlacementNotice] = useState<string | null>(null);
  const [schedulePage, setSchedulePage] = useState<{ period: string; index: number } | null>(null);
  const [scheduleFocus, setScheduleFocus] = useState<ScheduleFocus | null>(null);
  const notesTab = useRef<HTMLButtonElement>(null);
  const scheduleTab = useRef<HTMLButtonElement>(null);
  const flowTrigger = useRef<HTMLElement | null>(null);
  const returnFocus = useRef<"trigger" | "tab" | null>(null);
  const {
    busy: returningCard, notice: returnNotice, hasRequestInFlight: hasReturnInFlight, returnToNotes, retry: retryReturn,
  } = useReturnCardToNotes(tripId, (originalDate, verified) => {
    setScheduleFocus({ date: originalDate });
    setPlacementToast(verified ? "최신 여행 노트에서 카드를 확인했어요." : "카드를 여행 노트로 돌렸어요.");
  });
  const workspaceActionOpen = flow !== null || returningCard;
  const quickCard = useQuickCard({
    tripId,
    workspaceActionOpen,
    onSaveStart: () => setPlacementToast(null),
  });
  const { tripMissing, canOpenEditor, canPlace, hasRequestInFlight } = quickCard;
  const choosingPeriod = flow?.step === "period";

  const responseStatus = query.error instanceof WorkspaceRequestError ? query.error.status : null;
  const missing = tripMissing || responseStatus === 404;
  const workspace = missing ? null : query.data ?? null;
  const period = workspace ? tripDays(workspace.trip) : null;
  const periodKey = `${workspace?.trip.startDate}/${workspace?.trip.endDate}`;
  const notes = workspace?.cards.filter((card) => card.scheduledDate === null) ?? [];
  useEffect(() => {
    if (!query.data && responseStatus === 401) window.location.replace("/login");
  }, [query.data, responseStatus]);

  useEffect(() => {
    function refreshAfterBack(event: PageTransitionEvent) {
      if (event.persisted && !workspaceActionOpen && !hasRequestInFlight() && !hasReturnInFlight()) {
        void reloadWorkspace(queryClient, tripId).catch((error: unknown) => {
          if (error instanceof WorkspaceRequestError && error.status === 401) window.location.replace("/login");
        });
      }
    }

    window.addEventListener("pageshow", refreshAfterBack);
    return () => window.removeEventListener("pageshow", refreshAfterBack);
  }, [queryClient, tripId, hasRequestInFlight, hasReturnInFlight, workspaceActionOpen]);

  useEffect(() => {
    if (placementToast === null) return;
    const timer = window.setTimeout(() => setPlacementToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [placementToast]);

  useEffect(() => {
    if (flow || !returnFocus.current) return;
    const trigger = returnFocus.current === "trigger" ? flowTrigger.current : null;
    returnFocus.current = null;
    flowTrigger.current = null;
    const activeTab = tab === "schedule" ? scheduleTab : notesTab;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    else activeTab.current?.focus({ preventScroll: true });
  }, [flow, tab]);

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
    if (!workspace || flow || !canPlace || hasRequestInFlight() || hasReturnInFlight()) return;
    if (card.scheduledDate !== null && !period) return;
    flowTrigger.current = trigger;
    setPlacementNotice(null);
    setPlacementToast(null);
    setScheduleFocus(null);
    setFlow(period
      ? { step: "date", card, workspace }
      : { step: "period", entry: { from: "card", cardId: card.id }, version: workspace.version });
  }

  function openSchedulePeriod(trigger: HTMLButtonElement) {
    if (!workspace || flow || !canPlace || hasRequestInFlight() || hasReturnInFlight()) return;
    const { startDate, endDate } = workspace.trip;
    flowTrigger.current = trigger;
    setPlacementNotice(null);
    setPlacementToast(null);
    setFlow({
      step: "period",
      entry: { from: "schedule", initialPeriod: startDate && endDate ? { startDate, endDate } : undefined },
      version: workspace.version,
    });
  }

  function returnScheduledCard(card: TripCard) {
    if (!workspace || flow || !canPlace || hasRequestInFlight() || hasReturnInFlight()) return;
    if (card.scheduledDate === null) return;
    setPlacementToast(null);
    setScheduleFocus(null);
    returnToNotes({ cardId: card.id, originalDate: card.scheduledDate, version: workspace.version });
  }

  function retryReturningCard() {
    if (flow || !canPlace || hasRequestInFlight() || hasReturnInFlight()) return;
    setPlacementToast(null);
    retryReturn();
  }

  function closeFlow(focus: "trigger" | "tab" = "trigger") {
    returnFocus.current = focus;
    setFlow(null);
  }

  function finishPeriodSetup(latest: Workspace) {
    if (flow?.step !== "period") return;
    const { entry } = flow;
    if (entry.from === "schedule") {
      closeFlow("tab");
      return;
    }
    const card = latest.cards.find((card) => card.id === entry.cardId && card.scheduledDate === null);
    if (!card || !tripDays(latest.trip)) {
      setPlacementNotice("배치할 카드나 여행 기간이 바뀌었어요. 여행 노트에서 다시 확인해 주세요.");
      closeFlow();
      return;
    }
    setFlow({ step: "date", card, workspace: latest });
  }

  function finishPlacement(date: string, latest: Workspace, verified: boolean) {
    if (flow?.step !== "date") return;
    const latestPeriod = tripDays(latest.trip);
    const dayNumber = latestPeriod ? tripDayNumber(latestPeriod, date) : null;
    if (dayNumber === null) return;

    if (flow.card.scheduledDate === null) {
      setTab("notes");
      setPlacementToast(`DAY ${dayNumber}에 배치했어요.`);
      closeFlow("tab");
      return;
    }

    const { startDate, endDate } = latest.trip;
    setTab("schedule");
    setSchedulePage({ period: `${startDate}/${endDate}`, index: Math.floor((dayNumber - 1) / daysPerPage) });
    setScheduleFocus({ cardId: flow.card.id });
    setPlacementToast(verified
      ? `최신 일정에서 DAY ${dayNumber}에 있는 카드를 확인했어요.`
      : `DAY ${dayNumber}로 날짜를 변경했어요.`);
    setFlow(null);
    flowTrigger.current = null;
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
        actions={{
          canOpenEditor: canOpenEditor && !returningCard,
          canPlace: canPlace && !returningCard,
          onOpenEditor: setEditorFromNotes,
          onPlace: openPlacement,
        }}
        placementNotice={placementNotice}
        placementToast={placementToast}
        cardAdded={quickCard.added}
        quickCardForm={<QuickCardForm {...quickCard.form} />}
        logout={workspace && <LogoutButton disabled={returningCard} onSignedOut={clearWorkspace} />}
        schedule={workspace && (
          <>
            <ReturnCardFeedback
              busy={returningCard}
              message={returnNotice?.message}
              signIn={returnNotice?.kind === "save" || returnNotice?.kind === "verify" ? returnNotice.signIn : undefined}
              retryLabel={returnNotice?.kind === "verify" ? "배치 상태 다시 확인" :
                returnNotice?.kind === "save" ? "여행 노트로 다시 돌리기" : undefined}
              retryDisabled={!canPlace || workspaceActionOpen}
              onRetry={retryReturningCard}
            />
            <TripSchedule
              period={period}
              cards={workspace.cards}
              page={schedulePage?.period === periodKey ? schedulePage.index : 0}
              focusTarget={scheduleFocus}
              actionsDisabled={!canPlace}
              savingReturn={returningCard}
              returnNeedsVerification={returnNotice?.kind === "verify"}
              onPageChange={(index) => setSchedulePage({ period: periodKey, index })}
              onOpenPeriod={openSchedulePeriod}
              onMoveCard={openPlacement}
              onReturnCard={returnScheduledCard}
            />
          </>
        )}
        placementDialog={workspace && flow?.step === "date" && (
          <PlacementDialog
            key={flow.card.id}
            card={flow.card}
            workspace={flow.workspace}
            onClose={closeFlow}
            onPlaced={finishPlacement}
          />
        )}
      />
      {flow?.step === "period" && (
        <TripPeriodSetup
          tripId={tripId}
          cardId={flow.entry.from === "card" ? flow.entry.cardId : undefined}
          initialPeriod={flow.entry.from === "schedule" ? flow.entry.initialPeriod : undefined}
          initialVersion={flow.version}
          hasQuickDraft={Boolean(quickCard.form.title.trim())}
          onCancel={closeFlow}
          onComplete={finishPeriodSetup}
          onSignedOut={clearWorkspace}
        />
      )}
    </>
  );
}
