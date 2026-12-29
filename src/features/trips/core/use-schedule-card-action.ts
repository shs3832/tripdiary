import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import type { TripCard, Workspace } from "@/types/trip";
import { signInMessage } from "@/features/auth/data/auth-api";
import { WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import { tripDayNumber, tripDays } from "../trip-days";
import { useCardPlacementMutation } from "./use-card-placement-mutation";

type ScheduleCardAction = { cardId: string; version: string } & (
  | { kind: "move"; originalDate: string | null; date: string }
  | { kind: "return"; originalDate: string }
  | { kind: "reorder"; originalDate: string; beforeCardId: string | null }
);
type Notice =
  | { kind: "save" | "verify"; attempt: ScheduleCardAction; message: string; signIn?: boolean }
  | { kind: "blocked"; message: string };

function isAtTarget(cards: TripCard[], attempt: ScheduleCardAction) {
  if (attempt.kind !== "reorder") {
    const date = attempt.kind === "return" ? null : attempt.date;
    return cards.find((card) => card.id === attempt.cardId)?.scheduledDate === date;
  }
  const dayCards = cards.filter((card) => card.scheduledDate === attempt.originalDate);
  const index = dayCards.findIndex((card) => card.id === attempt.cardId);
  return index >= 0 && (dayCards[index + 1]?.id ?? null) === attempt.beforeCardId;
}

const retryMessage = {
  move: "노트가 이동하지 않았습니다. 최신 일정을 확인하고 다시 시도해 주세요.",
  return: "노트가 원래 날짜에 있습니다. 최신 일정을 확인하고 다시 시도해 주세요.",
  reorder: "순서가 변경되지 않았습니다. 최신 일정을 확인하고 다시 시도해 주세요.",
};

const failureMessage = {
  move: "노트를 옮기지 못했습니다. 최신 일정을 확인해 주세요.",
  return: "노트를 여행 노트로 옮기지 못했습니다. 최신 일정을 확인해 주세요.",
  reorder: "노트 순서를 바꾸지 못했습니다. 최신 일정을 확인해 주세요.",
};

export function useScheduleCardAction(
  tripId: string,
  onComplete: (action: ScheduleCardAction, latest: Workspace, verified: boolean) => void,
) {
  const queryClient = useQueryClient();
  const mutation = useCardPlacementMutation(tripId);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [progress, setProgress] = useState<"saving" | "checking" | null>(null);
  const inFlight = useRef(false);
  const hasRequestInFlight = useCallback(() => inFlight.current, []);

  async function verify(attempt: ScheduleCardAction) {
    setProgress("checking");
    try {
      const latest = await reloadWorkspace(queryClient, tripId);
      if (isAtTarget(latest.cards, attempt)) {
        onComplete(attempt, latest, true);
        return;
      }

      const currentCard = latest.cards.find((card) => card.id === attempt.cardId);
      const period = tripDays(latest.trip);
      const canRetry = attempt.kind === "move" ? period && tripDayNumber(period, attempt.date) !== null
        : attempt.kind === "return" || latest.version === attempt.version;
      if (currentCard?.scheduledDate === attempt.originalDate && canRetry) {
        setNotice({
          kind: "save",
          attempt: { ...attempt, version: latest.version },
          message: retryMessage[attempt.kind],
        });
      } else {
        setNotice({
          kind: "blocked",
          message: attempt.kind === "return"
            ? "노트의 일정이 변경됐습니다. 최신 노트와 일정을 확인해 주세요."
            : "여행 일정이 변경됐습니다. 최신 목록에서 이동할 위치를 다시 선택해 주세요.",
        });
      }
    } catch (error) {
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        kind: "verify",
        attempt,
        message: signIn ? signInMessage : "이동 결과를 확인하지 못했습니다. 다시 확인해 주세요.",
        signIn,
      });
    }
  }

  async function save(attempt: ScheduleCardAction) {
    try {
      const { cardId, version } = attempt;
      const latest = await mutation.mutateAsync(attempt.kind === "reorder"
        ? { cardId, version, scheduledDate: attempt.originalDate, beforeCardId: attempt.beforeCardId }
        : { cardId, version, scheduledDate: attempt.kind === "return" ? null : attempt.date });
      onComplete(attempt, latest, false);
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 401) {
        setNotice({ kind: "save", attempt, message: signInMessage, signIn: true });
      } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
        setNotice({ kind: "blocked", message: failureMessage[attempt.kind] });
      } else {
        await verify(attempt);
      }
    }
  }

  async function run(action: (attempt: ScheduleCardAction) => Promise<void>, attempt: ScheduleCardAction) {
    if (inFlight.current) return;
    inFlight.current = true;
    setProgress("saving");
    setNotice(null);
    try {
      await action(attempt);
    } finally {
      inFlight.current = false;
      setProgress(null);
    }
  }

  function changePlacement(attempt: ScheduleCardAction) {
    if (notice?.kind !== "verify") void run(save, attempt);
  }

  function retry() {
    if (notice?.kind === "save") void run(save, notice.attempt);
    if (notice?.kind === "verify") void run(verify, notice.attempt);
  }

  return { progress, notice, hasRequestInFlight, changePlacement, retry };
}
