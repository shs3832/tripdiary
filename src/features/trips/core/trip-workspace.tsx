"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { TripCard, TripSummary } from "@/types/trip";
import { signInMessage } from "@/features/auth/data/auth-api";
import { rememberTripDeletionResult, type TripDeletionResult } from "../data/trip-deletion-result";
import { updateCachedTrips } from "../data/trips-query";
import { workspacePath, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { QuickCardForm } from "../presentation/quick-card-form";
import paperLayout from "../presentation/paper-trip-layout.module.css";
import { ScheduleCardFeedback, TripSchedule } from "../presentation/trip-schedule";
import { TripWorkspaceView } from "../presentation/trip-workspace-view";
import { useDesktopWorkspace } from "../presentation/use-desktop-workspace";
import { useWorkspaceCardDrag } from "../presentation/use-workspace-card-drag";
import { tripDayNumber, tripDays } from "../trip-days";
import { placementMessage, useWorkspaceFlow } from "./use-workspace-flow";
import { CardMenuDeletion } from "./card-menu-deletion";
import { LogoutButton } from "./logout-button";
import { PlacementDialog } from "./placement-dialog";
import { TripSettings } from "./trip-settings";
import { TripPeriodSetup } from "./trip-period-setup";
import { useTripSession } from "./trip-session";
import { useQuickCard } from "./use-quick-card";
import { useScheduleCardAction } from "./use-schedule-card-action";
import { useWorkspaceUi } from "./workspace-provider";

type ScheduleChange = { kind: "move"; date: string } | { kind: "return" } | { kind: "reorder"; beforeCardId: string | null };

const scheduleRetryLabels = {
  move: "노트 이동 다시 시도",
  return: "노트로 다시 이동",
  reorder: "순서 변경 다시 시도",
};

export function TripWorkspace({ tripId }: { tripId: string }) {
  const desktop = useDesktopWorkspace();
  const router = useRouter();
  const { leave, listClient, restoreCount } = useTripSession();
  const lastRestore = useRef(restoreCount);
  const queryClient = useQueryClient();
  const query = useQuery(workspaceQuery(tripId));
  const clearQuickTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const editorOrigin = useWorkspaceUi((state) => state.editorOrigin);
  const setEditorOrigin = useWorkspaceUi((state) => state.setEditorOrigin);
  const pendingDeletionResult = useWorkspaceUi((state) => state.cardDeletionResult);
  const setCardDeletionResult = useWorkspaceUi((state) => state.setCardDeletionResult);
  const [deletionResult] = useState(() => pendingDeletionResult?.tripId === tripId ? pendingDeletionResult : null);
  const [deleteSessionExpired, setDeleteSessionExpired] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [leavingDeletedTrip, setLeavingDeletedTrip] = useState(false);
  const [workspaceFeedback, setWorkspaceFeedback] = useState<{ message: string; visible: boolean } | null>(null);
  function notify(message: string | null, visible = false) {
    setWorkspaceFeedback(message ? { message, visible } : null);
  }
  const screens = useWorkspaceFlow(query.data, desktop, editorOrigin, notify);
  const { flow, navigation } = screens;
  const {
    progress, notice: scheduleNotice, hasRequestInFlight: hasPlacementInFlight, changePlacement, retry,
  } = useScheduleCardAction(tripId, (action, latest, verified) => {
    if (action.kind === "return") {
      navigation.setFocusTarget({ date: action.originalDate });
      notify(verified ? "여행 노트에서 이동한 노트를 확인했습니다." : "여행 노트로 이동했습니다.", verified || !desktop);
      return;
    }
    const date = action.kind === "move" ? action.date : action.originalDate;
    const latestPeriod = tripDays(latest.trip);
    const dayNumber = latestPeriod ? tripDayNumber(latestPeriod, date) : null;
    navigation.showCard(action.cardId, latest.trip, dayNumber);
    if (action.kind === "move" && dayNumber !== null) {
      notify(placementMessage(dayNumber, action.originalDate === null, verified), verified);
    } else {
      notify(verified ? "최신 일정에서 노트 순서를 확인했습니다." : "노트 순서를 변경했습니다.", verified);
    }
  });
  const savingPlacement = progress !== null;
  const workspaceActionOpen = flow !== null || savingPlacement || signingOut;
  const quickCard = useQuickCard({
    tripId,
    workspaceActionOpen,
    onSaveStart: () => notify(null),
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
  const notes = workspace?.cards.filter((card) => card.scheduledDate === null) ?? [];
  const drag = useWorkspaceCardDrag({
    version: workspace?.version ?? "",
    page: navigation.schedule.page,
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
    if (!navigation.schedule.focusTarget) navigation.focusPanel();
  });

  useEffect(() => {
    if (!deletionResult) return;
    const timer = window.setTimeout(() => {
      setWorkspaceFeedback({
        message: deletionResult.verifiedByRead ? "노트가 삭제된 것을 확인했습니다." : "노트를 삭제했습니다.",
        visible: deletionResult.verifiedByRead,
      });
      focusAfterDeletion();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [deletionResult]);

  useEffect(() => {
    if (!query.data && queryExpired) leave();
  }, [leave, query.data, queryExpired]);

  useEffect(() => {
    if (lastRestore.current === restoreCount) return;
    lastRestore.current = restoreCount;
    if (!workspaceActionOpen && !hasRequestInFlight() && !hasPlacementInFlight()) {
      void reloadWorkspace(queryClient, tripId).catch((error: unknown) => {
        if (error instanceof WorkspaceRequestError && error.status === 401) leave();
      });
    }
  }, [restoreCount, leave, queryClient, tripId, hasRequestInFlight, hasPlacementInFlight, workspaceActionOpen]);

  useEffect(() => {
    if (workspaceFeedback === null) return;
    const timer = window.setTimeout(() => setWorkspaceFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [workspaceFeedback]);

  const allowDelete = canPlace && !savingPlacement && !needsSignIn && scheduleNotice?.kind !== "verify";

  function canStartAction() {
    return !flow && canPlace && !hasRequestInFlight() && !hasPlacementInFlight();
  }

  function openDeletion(card: TripCard, trigger: HTMLElement) {
    if (workspace && allowDelete && canStartAction()) {
      screens.open({ step: "delete", card, version: workspace.version }, trigger);
    }
  }

  function openPlacement(card: TripCard, trigger: HTMLElement) {
    if (workspace && canStartAction()) screens.openPlacement(card, trigger);
  }

  function openSchedulePeriod(trigger: HTMLButtonElement) {
    if (workspace && canStartAction()) screens.openSchedulePeriod(trigger);
  }

  function changeScheduledCard(card: TripCard, action: ScheduleChange) {
    if (!workspace || !canStartAction()) return;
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
    notify(null);
    navigation.setFocusTarget(null);
  }

  function retryScheduleCardAction() {
    if (!canStartAction()) return;
    notify(null);
    retry();
  }

  function clearWorkspace() {
    clearQuickTitle("");
    queryClient.clear();
  }

  function updateTripSummary(trip: TripSummary) {
    void updateCachedTrips(listClient, (trips) => trips.map((item) => item.id === trip.id ? trip : item));
  }

  async function returnAfterTripDeletion(result: TripDeletionResult) {
    setLeavingDeletedTrip(true);
    clearQuickTitle("");
    queryClient.removeQueries({ queryKey: workspaceQuery(tripId).queryKey, exact: true });
    await updateCachedTrips(listClient, (trips) => trips.filter((trip) => trip.id !== tripId));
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
        hasScheduledNotes={Boolean(workspace?.cards.some((card) => card.scheduledDate !== null))}
        notesAwaitingRefresh={submission.status === "refreshing" || submission.status === "retry-refresh"}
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
        {...navigation.view}
        drag={drag}
        actions={{
          canOpenEditor: canOpenEditor && !savingPlacement,
          canPlace: canPlace && !savingPlacement,
          onSettings: (trigger) => {
            if (workspace && canStartAction()) screens.open({ step: "settings", initial: workspace }, trigger);
          },
          onOpenEditor: (cardId) => setEditorOrigin({ cardId, scheduledDate: null }),
          onPlace: openPlacement,
          onDelete: allowDelete ? openDeletion : undefined,
          onOpenPeriod: openSchedulePeriod,
        }}
        placementNotice={screens.placementNotice}
        workspaceFeedback={workspaceFeedback}
        cardAdded={quickCard.added}
        quickCardForm={<QuickCardForm {...quickCard.form} />}
        logout={!needsSignIn && (
          <LogoutButton
            buttonClassName={paperLayout.logoutButton}
            disabled={savingPlacement || submission.status === "saving" || submission.status === "refreshing"}
            hasDraft={hasQuickDraft}
            onPendingChange={setSigningOut}
            onSignedOut={clearWorkspace}
          />
        )}
        schedule={workspace && (
          <>
            <ScheduleCardFeedback
              progress={progress}
              message={scheduleNotice?.message}
              signIn={scheduleNotice?.kind === "save" || scheduleNotice?.kind === "verify" ? scheduleNotice.signIn : undefined}
              retryLabel={scheduleNotice?.kind === "verify" ? "이동 결과 다시 확인" :
                scheduleNotice?.kind === "save" ? scheduleRetryLabels[scheduleNotice.attempt.kind] : undefined}
              retryDisabled={!canPlace || workspaceActionOpen}
              onRetry={retryScheduleCardAction}
            />
            <TripSchedule
              period={period}
              cards={workspace.cards}
              desktop={desktop}
              drag={drag}
              {...navigation.schedule}
              actionsDisabled={!canPlace}
              savingPlacement={savingPlacement}
              placementNeedsVerification={scheduleNotice?.kind === "verify"}
              editCard={canOpenEditor && !savingPlacement ? {
                tripHref: workspacePath(tripId),
                onOpen: (card) => setEditorOrigin({ cardId: card.id, scheduledDate: card.scheduledDate }),
              } : undefined}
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
            onClose={screens.close}
            onPlaced={screens.finishPlacement}
          />
        )}
      />
      {flow?.step === "delete" && (
        <CardMenuDeletion
          tripId={tripId}
          base={flow}
          onCancel={(expired) => {
            if (expired) setDeleteSessionExpired(true);
            screens.close();
          }}
          onDeleted={screens.finishDeletion}
        />
      )}
      {flow?.step === "settings" && (
        <TripSettings
          initial={flow.initial}
          hasQuickDraft={hasQuickDraft}
          onSignedOut={clearWorkspace}
          onDeleteExit={returnAfterTripDeletion}
          onClose={(saved) => {
            screens.close("trigger");
            if (saved) {
              const latest = queryClient.getQueryData(workspaceQuery(tripId).queryKey);
              if (latest) updateTripSummary(latest.trip);
              notify("여행 설정을 저장했습니다.", true);
            }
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
          onCancel={screens.close}
          onComplete={(latest) => {
            updateTripSummary(latest.trip);
            screens.finishPeriodSetup(latest);
          }}
          onSignedOut={clearWorkspace}
        />
      )}
    </>
  );
}
