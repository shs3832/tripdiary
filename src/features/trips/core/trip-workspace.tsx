"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import type { TripCard, TripPeriod, Workspace } from "@/types/trip";
import { signInMessage } from "../data/auth-api";
import { rememberTripDeletionResult, type TripDeletionResult } from "../data/trip-deletion-result";
import { workspacePath, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { QuickCardForm } from "../presentation/quick-card-form";
import { ScheduleCardFeedback, TripSchedule } from "../presentation/trip-schedule";
import { TripWorkspaceView } from "../presentation/trip-workspace-view";
import { useDesktopWorkspace } from "../presentation/use-desktop-workspace";
import { useWorkspaceCardDrag } from "../presentation/use-workspace-card-drag";
import { daysPerPage, tripDayNumber, tripDays } from "../trip-days";
import type { ScheduleFocus, WorkspaceTab } from "../workspace-types";
import { CardMenuDeletion } from "./card-menu-deletion";
import { LogoutButton } from "./logout-button";
import { PlacementDialog } from "./placement-dialog";
import { TripSettings } from "./trip-settings";
import { TripPeriodSetup } from "./trip-period-setup";
import { useLeaveTripSession } from "./trip-session";
import { useQuickCard } from "./use-quick-card";
import { useScheduleCardAction } from "./use-schedule-card-action";
import { useWorkspaceUi } from "./workspace-provider";

type PeriodEntry = { from: "schedule"; initialPeriod?: TripPeriod } | { from: "card"; cardId: string };

type WorkspaceFlow =
  | { step: "delete"; card: TripCard; version: string }
  | { step: "settings"; initial: Workspace }
  | { step: "period"; entry: PeriodEntry; version: string }
  | { step: "date"; card: TripCard; workspace: Workspace };

type ScheduleChange = { kind: "move"; date: string } | { kind: "return" } | { kind: "reorder"; beforeCardId: string | null };

const scheduleRetryLabels = {
  move: "카드 이동 다시 시도",
  return: "여행 노트로 다시 돌리기",
  reorder: "순서 변경 다시 시도",
};

function placementMessage(day: number, firstPlacement: boolean, verified: boolean) {
  if (verified) return `최신 일정에서 DAY ${day}에 있는 카드를 확인했어요.`;
  return firstPlacement ? `DAY ${day}에 배치했어요.` : `DAY ${day}로 날짜를 변경했어요.`;
}

export function TripWorkspace({ tripId }: { tripId: string }) {
  const desktop = useDesktopWorkspace();
  const router = useRouter();
  const leave = useLeaveTripSession();
  const queryClient = useQueryClient();
  const query = useQuery(workspaceQuery(tripId));
  const clearQuickTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const editorOrigin = useWorkspaceUi((state) => state.editorOrigin);
  const setEditorOrigin = useWorkspaceUi((state) => state.setEditorOrigin);
  const pendingDeletionResult = useWorkspaceUi((state) => state.cardDeletionResult);
  const setCardDeletionResult = useWorkspaceUi((state) => state.setCardDeletionResult);
  const [deletionResult] = useState(() => pendingDeletionResult?.tripId === tripId ? pendingDeletionResult : null);
  const [tab, setTab] = useState<WorkspaceTab>(() => editorOrigin?.scheduledDate ? "schedule" : "notes");
  const [flow, setFlow] = useState<WorkspaceFlow | null>(null);
  const [deleteSessionExpired, setDeleteSessionExpired] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [leavingDeletedTrip, setLeavingDeletedTrip] = useState(false);
  const [workspaceToast, setWorkspaceToast] = useState<string | null>(null);
  const [placementNotice, setPlacementNotice] = useState<string | null>(null);
  const [schedulePage, setSchedulePage] = useState<{ period: string; index: number } | null>(() => {
    const trip = query.data?.trip;
    if (!trip || !editorOrigin?.scheduledDate) return null;
    const period = tripDays(trip);
    const day = period ? tripDayNumber(period, editorOrigin.scheduledDate) : null;
    return day === null ? null : {
      period: `${trip.startDate}/${trip.endDate}`,
      index: Math.floor((day - 1) / daysPerPage),
    };
  });
  const [scheduleFocus, setScheduleFocus] = useState<ScheduleFocus | null>(() => {
    if (!editorOrigin?.scheduledDate) return null;
    const card = query.data?.cards.find(({ id }) => id === editorOrigin.cardId);
    if (card?.scheduledDate === editorOrigin.scheduledDate) return { cardId: card.id };
    const trip = query.data?.trip;
    const period = trip ? tripDays(trip) : null;
    if (period && tripDayNumber(period, editorOrigin.scheduledDate) !== null) return { date: editorOrigin.scheduledDate };
    return trip?.startDate ? { date: trip.startDate } : null;
  });
  const notesTab = useRef<HTMLButtonElement>(null);
  const scheduleTab = useRef<HTMLButtonElement>(null);
  const notesHeading = useRef<HTMLHeadingElement>(null);
  const scheduleHeading = useRef<HTMLHeadingElement>(null);
  const flowTrigger = useRef<HTMLElement | null>(null);
  const returnFocus = useRef<"trigger" | "panel" | null>(null);
  const notesFocus = desktop ? notesHeading : notesTab;
  const schedulePanelFocus = desktop ? scheduleHeading : scheduleTab;
  const {
    busy: savingPlacement, notice: scheduleNotice, hasRequestInFlight: hasPlacementInFlight, changePlacement, retry,
  } = useScheduleCardAction(tripId, (action, latest, verified) => {
    if (action.kind === "return") {
      setScheduleFocus({ date: action.originalDate });
      setWorkspaceToast(verified ? "최신 여행 노트에서 카드를 확인했어요." : "카드를 여행 노트로 돌렸어요.");
      return;
    }
    const date = action.kind === "move" ? action.date : action.originalDate;
    const latestPeriod = tripDays(latest.trip);
    const dayNumber = latestPeriod ? tripDayNumber(latestPeriod, date) : null;
    if (dayNumber !== null) {
      const { startDate, endDate } = latest.trip;
      setSchedulePage({ period: `${startDate}/${endDate}`, index: Math.floor((dayNumber - 1) / daysPerPage) });
    }
    if (action.kind === "move") setTab("schedule");
    setScheduleFocus({ cardId: action.cardId });
    if (action.kind === "move" && dayNumber !== null) {
      setWorkspaceToast(placementMessage(dayNumber, action.originalDate === null, verified));
    } else {
      setWorkspaceToast(verified ? "최신 일정에서 카드 순서를 확인했어요." : "카드 순서를 변경했어요.");
    }
  });
  const workspaceActionOpen = flow !== null || savingPlacement || signingOut;
  const quickCard = useQuickCard({
    tripId,
    workspaceActionOpen,
    onSaveStart: () => setWorkspaceToast(null),
  });
  const { tripMissing, canOpenEditor, canPlace, hasRequestInFlight } = quickCard;
  const choosingPeriod = flow?.step === "period";

  const responseStatus = query.error instanceof WorkspaceRequestError ? query.error.status : null;
  const submission = quickCard.form.submission;
  const hasQuickDraft = Boolean(quickCard.form.title.trim());
  const queryExpired = responseStatus === 401 || deleteSessionExpired;
  const needsSignIn = queryExpired || ("signIn" in submission && submission.signIn) ||
    (scheduleNotice && "signIn" in scheduleNotice && scheduleNotice.signIn);
  const missing = tripMissing || responseStatus === 404;
  const workspace = missing ? null : query.data ?? null;
  const period = workspace ? tripDays(workspace.trip) : null;
  const periodKey = `${workspace?.trip.startDate}/${workspace?.trip.endDate}`;
  const notes = workspace?.cards.filter((card) => card.scheduledDate === null) ?? [];
  const drag = useWorkspaceCardDrag({
    version: workspace?.version ?? "",
    enabled: Boolean(period) && canPlace && !workspaceActionOpen && scheduleNotice?.kind !== "verify",
    desktop,
    onMove: (card, date) => changeScheduledCard(card, date === null ? { kind: "return" } : { kind: "move", date }),
    onReorder: (card, beforeCardId) => changeScheduledCard(card, { kind: "reorder", beforeCardId }),
  });
  useEffect(() => {
    // Each editor entry is consumed by the next workspace mount.
    setEditorOrigin(null);
    setCardDeletionResult(null);
  }, [setCardDeletionResult, setEditorOrigin]);

  const focusAfterDeletion = useEffectEvent(() => {
    if (!scheduleFocus) (tab === "schedule" ? schedulePanelFocus : notesFocus).current?.focus();
  });

  useEffect(() => {
    if (!deletionResult) return;
    const timer = window.setTimeout(() => {
      setWorkspaceToast(deletionResult.verifiedByRead ? "카드가 삭제된 상태예요." : "카드를 삭제했어요.");
      focusAfterDeletion();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [deletionResult]);

  useEffect(() => {
    if (!query.data && queryExpired) leave();
  }, [leave, query.data, queryExpired]);

  useEffect(() => {
    function refreshAfterBack(event: PageTransitionEvent) {
      if (event.persisted && !workspaceActionOpen && !hasRequestInFlight() && !hasPlacementInFlight()) {
        void reloadWorkspace(queryClient, tripId).catch((error: unknown) => {
          if (error instanceof WorkspaceRequestError && error.status === 401) leave();
        });
      }
    }

    window.addEventListener("pageshow", refreshAfterBack);
    return () => window.removeEventListener("pageshow", refreshAfterBack);
  }, [leave, queryClient, tripId, hasRequestInFlight, hasPlacementInFlight, workspaceActionOpen]);

  useEffect(() => {
    if (workspaceToast === null) return;
    const timer = window.setTimeout(() => setWorkspaceToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [workspaceToast]);

  useEffect(() => {
    if (flow || !returnFocus.current) return;
    const trigger = returnFocus.current === "trigger" ? flowTrigger.current : null;
    returnFocus.current = null;
    flowTrigger.current = null;
    const activePanel = tab === "schedule" ? schedulePanelFocus : notesFocus;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    else activePanel.current?.focus({ preventScroll: true });
  }, [flow, tab, notesFocus, schedulePanelFocus]);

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

  const allowDelete = canPlace && !savingPlacement && !needsSignIn && scheduleNotice?.kind !== "verify";

  function openDeletion(card: TripCard, trigger: HTMLElement) {
    if (!workspace || flow || !allowDelete || hasRequestInFlight() || hasPlacementInFlight()) return;
    flowTrigger.current = trigger;
    setWorkspaceToast(null);
    setScheduleFocus(null);
    window.history.pushState({ ...window.history.state, cardMenuDelete: true }, "");
    setFlow({ step: "delete", card, version: workspace.version });
  }

  function openPlacement(card: TripCard, trigger: HTMLElement) {
    if (!workspace || flow || !canPlace || hasRequestInFlight() || hasPlacementInFlight()) return;
    if (card.scheduledDate !== null && !period) return;
    flowTrigger.current = trigger;
    setPlacementNotice(null);
    setWorkspaceToast(null);
    setScheduleFocus(null);
    setFlow(period
      ? { step: "date", card, workspace }
      : { step: "period", entry: { from: "card", cardId: card.id }, version: workspace.version });
  }

  function openSchedulePeriod(trigger: HTMLButtonElement) {
    if (!workspace || flow || !canPlace || hasRequestInFlight() || hasPlacementInFlight()) return;
    const { startDate, endDate } = workspace.trip;
    flowTrigger.current = trigger;
    setPlacementNotice(null);
    setWorkspaceToast(null);
    setFlow({
      step: "period",
      entry: { from: "schedule", initialPeriod: startDate && endDate ? { startDate, endDate } : undefined },
      version: workspace.version,
    });
  }

  function changeScheduledCard(card: TripCard, action: ScheduleChange) {
    if (!workspace || flow || !canPlace || hasRequestInFlight() || hasPlacementInFlight()) return;
    const originalDate = card.scheduledDate;
    const common = { cardId: card.id, version: workspace.version };
    if (action.kind === "move") {
      if (!period || originalDate === action.date || tripDayNumber(period, action.date) === null) return;
      changePlacement({ ...action, ...common, originalDate });
    } else {
      if (originalDate === null) return;
      if (action.kind === "reorder") {
        const dayCards = workspace.cards.filter((item) => item.scheduledDate === originalDate);
        const index = dayCards.findIndex((item) => item.id === card.id);
        if (index < 0 || (dayCards[index + 1]?.id ?? null) === action.beforeCardId) return;
      }
      changePlacement({ ...action, ...common, originalDate });
    }
    setWorkspaceToast(null);
    setScheduleFocus(null);
  }

  function retryScheduleCardAction() {
    if (flow || !canPlace || hasRequestInFlight() || hasPlacementInFlight()) return;
    setWorkspaceToast(null);
    retry();
  }

  function closeFlow(focus: "trigger" | "panel" = "trigger") {
    returnFocus.current = focus;
    setFlow(null);
  }

  function finishPeriodSetup(latest: Workspace) {
    if (flow?.step !== "period") return;
    const { entry } = flow;
    if (entry.from === "schedule") {
      if (desktop) setTab("schedule");
      closeFlow("panel");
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

    const firstPlacement = flow.card.scheduledDate === null;
    if (firstPlacement && !desktop) {
      setTab("notes");
      setWorkspaceToast(`DAY ${dayNumber}에 배치했어요.`);
      closeFlow("panel");
      return;
    }

    const { startDate, endDate } = latest.trip;
    setTab("schedule");
    setSchedulePage({ period: `${startDate}/${endDate}`, index: Math.floor((dayNumber - 1) / daysPerPage) });
    setScheduleFocus({ cardId: flow.card.id });
    setWorkspaceToast(placementMessage(dayNumber, firstPlacement, verified));
    setFlow(null);
    flowTrigger.current = null;
  }

  function clearWorkspace() {
    clearQuickTitle("");
    queryClient.clear();
  }

  function returnAfterTripDeletion(result: TripDeletionResult) {
    setLeavingDeletedTrip(true);
    clearQuickTitle("");
    queryClient.removeQueries({ queryKey: workspaceQuery(tripId).queryKey, exact: true });
    rememberTripDeletionResult(result);
    router.replace("/trips");
  }

  if (leavingDeletedTrip) return <p role="status">내 여행으로 이동하는 중…</p>;

  return (
    <>
      <TripWorkspaceView
        hidden={choosingPeriod || flow?.step === "settings"}
        desktop={desktop}
        signingOut={signingOut}
        trip={workspace?.trip ?? null}
        tripHref={workspacePath(tripId)}
        notes={notes}
        load={{
          missing,
          loading: !workspace && query.isFetching,
          error: !workspace && !missing && !queryExpired && query.isError && !query.isFetching,
          signIn: queryExpired && workspace ? signInMessage : null,
          retry: async () => {
            const result = await query.refetch();
            if (result.isSuccess) setDeleteSessionExpired(false);
          },
        }}
        tabs={{ selected: tab, onChange: setTab, onKeyDown: switchView }}
        notesTabRef={notesTab}
        scheduleTabRef={scheduleTab}
        notesHeadingRef={notesHeading}
        scheduleHeadingRef={scheduleHeading}
        drag={drag}
        actions={{
          canOpenEditor: canOpenEditor && !savingPlacement,
          canPlace: canPlace && !savingPlacement,
          onSettings: (trigger) => {
            if (!workspace || flow || hasRequestInFlight() || hasPlacementInFlight()) return;
            flowTrigger.current = trigger;
            setWorkspaceToast(null);
            window.history.pushState({ ...window.history.state, tripSettings: true }, "");
            setFlow({ step: "settings", initial: workspace });
          },
          onOpenEditor: (cardId) => setEditorOrigin({ cardId, scheduledDate: null }),
          onPlace: openPlacement,
          onDelete: allowDelete ? openDeletion : undefined,
          onOpenPeriod: openSchedulePeriod,
        }}
        placementNotice={placementNotice}
        workspaceToast={workspaceToast}
        cardAdded={quickCard.added}
        quickCardForm={<QuickCardForm {...quickCard.form} />}
        logout={!needsSignIn && (
          <LogoutButton
            disabled={savingPlacement || submission.status === "saving" || submission.status === "refreshing"}
            hasDraft={hasQuickDraft}
            onPendingChange={setSigningOut}
            onSignedOut={clearWorkspace}
          />
        )}
        schedule={workspace && (
          <>
            <ScheduleCardFeedback
              busy={savingPlacement}
              message={scheduleNotice?.message}
              signIn={scheduleNotice?.kind === "save" || scheduleNotice?.kind === "verify" ? scheduleNotice.signIn : undefined}
              retryLabel={scheduleNotice?.kind === "verify" ? "배치 상태 다시 확인" :
                scheduleNotice?.kind === "save" ? scheduleRetryLabels[scheduleNotice.attempt.kind] : undefined}
              retryDisabled={!canPlace || workspaceActionOpen}
              onRetry={retryScheduleCardAction}
            />
            <TripSchedule
              period={period}
              cards={workspace.cards}
              desktop={desktop}
              drag={drag}
              page={schedulePage?.period === periodKey ? schedulePage.index : 0}
              focusTarget={scheduleFocus}
              actionsDisabled={!canPlace}
              savingPlacement={savingPlacement}
              placementNeedsVerification={scheduleNotice?.kind === "verify"}
              editCard={canOpenEditor && !savingPlacement ? {
                tripHref: workspacePath(tripId),
                onOpen: (card) => setEditorOrigin({ cardId: card.id, scheduledDate: card.scheduledDate }),
              } : undefined}
              onPageChange={(index) => setSchedulePage({ period: periodKey, index })}
              onOpenPeriod={openSchedulePeriod}
              onMoveCard={openPlacement}
              onDeleteCard={allowDelete ? openDeletion : undefined}
              onReturnCard={(card) => changeScheduledCard(card, { kind: "return" })}
              onReorderCard={(card, beforeCardId) => changeScheduledCard(card, { kind: "reorder", beforeCardId })}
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
      {flow?.step === "delete" && (
        <CardMenuDeletion
          tripId={tripId}
          base={flow}
          onCancel={(expired) => {
            if (expired) setDeleteSessionExpired(true);
            closeFlow();
          }}
          onDeleted={(verified) => {
            setWorkspaceToast(verified ? "카드가 삭제된 상태예요." : "카드를 삭제했어요.");
            if (flow.card.scheduledDate) {
              setScheduleFocus({ date: flow.card.scheduledDate });
              flowTrigger.current = null;
              setFlow(null);
            } else {
              closeFlow("panel");
            }
          }}
        />
      )}
      {flow?.step === "settings" && (
        <TripSettings
          initial={flow.initial}
          hasQuickDraft={hasQuickDraft}
          onSignedOut={clearWorkspace}
          onDeleteExit={returnAfterTripDeletion}
          onClose={(saved) => {
            closeFlow("trigger");
            if (saved) setWorkspaceToast("여행 설정을 저장했어요.");
          }}
        />
      )}
      {flow?.step === "period" && (
        <TripPeriodSetup
          tripId={tripId}
          cardId={flow.entry.from === "card" ? flow.entry.cardId : undefined}
          initialPeriod={flow.entry.from === "schedule" ? flow.entry.initialPeriod : undefined}
          initialVersion={flow.version}
          hasQuickDraft={hasQuickDraft}
          onCancel={closeFlow}
          onComplete={finishPeriodSetup}
          onSignedOut={clearWorkspace}
        />
      )}
    </>
  );
}
