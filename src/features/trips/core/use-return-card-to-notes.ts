import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { signInMessage } from "../data/auth-api";
import { WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import { useCardPlacementMutation } from "./use-card-placement-mutation";

type ReturnAttempt = { cardId: string; originalDate: string; version: string };
type Notice =
  | { kind: "save" | "verify"; attempt: ReturnAttempt; message: string; signIn?: boolean }
  | { kind: "blocked"; message: string };

export function useReturnCardToNotes(tripId: string, onComplete: (originalDate: string, verified: boolean) => void) {
  const queryClient = useQueryClient();
  const mutation = useCardPlacementMutation(tripId);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const hasRequestInFlight = useCallback(() => inFlight.current, []);

  async function verify(attempt: ReturnAttempt) {
    try {
      const latest = await reloadWorkspace(queryClient, tripId);
      const currentCard = latest.cards.find((card) => card.id === attempt.cardId);
      if (currentCard?.scheduledDate === null) {
        onComplete(attempt.originalDate, true);
      } else if (currentCard?.scheduledDate === attempt.originalDate) {
        setNotice({
          kind: "save",
          attempt: { ...attempt, version: latest.version },
          message: "카드가 원래 날짜에 있어요. 최신 일정을 확인하고 다시 시도해 주세요.",
        });
      } else {
        setNotice({
          kind: "blocked",
          message: "카드의 배치 상태가 바뀌었어요. 최신 노트와 일정을 확인해 주세요.",
        });
      }
    } catch (error) {
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        kind: "verify",
        attempt,
        message: signIn ? signInMessage : "이동 결과를 확인하지 못했어요. 배치 상태를 다시 확인해 주세요.",
        signIn,
      });
    }
  }

  async function save(attempt: ReturnAttempt) {
    try {
      await mutation.mutateAsync({ cardId: attempt.cardId, version: attempt.version, scheduledDate: null });
      onComplete(attempt.originalDate, false);
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 401) {
        setNotice({ kind: "save", attempt, message: signInMessage, signIn: true });
      } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
        setNotice({ kind: "blocked", message: "카드를 여행 노트로 돌리지 못했어요. 최신 일정을 확인해 주세요." });
      } else {
        await verify(attempt);
      }
    }
  }

  async function run(action: (attempt: ReturnAttempt) => Promise<void>, attempt: ReturnAttempt) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    try {
      await action(attempt);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function returnToNotes(attempt: ReturnAttempt) {
    if (notice?.kind !== "verify") void run(save, attempt);
  }

  function retry() {
    if (notice?.kind === "save") void run(save, notice.attempt);
    if (notice?.kind === "verify") void run(verify, notice.attempt);
  }

  return { busy, notice, hasRequestInFlight, returnToNotes, retry };
}
