import { useQueryClient } from "@tanstack/react-query";
import { type RefObject, useCallback, useState } from "react";
import { signInMessage } from "@/features/auth/data/auth-api";
import type { TripDeletionResult } from "../data/trip-deletion-result";
import { deleteTrip, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import type { TripDeletionCheck, TripDeletionState } from "../trip-deletion";

const checkMessages: Record<TripDeletionCheck, string | undefined> = {
  preview: undefined,
  changed: "여행 정보가 바뀌었어요. 최신 내용을 확인해 주세요.",
  unknown: "여행이 아직 목록에 있습니다. 삭제하려면 다시 확인해 주세요.",
};

export function useTripDeletion(
  tripId: string,
  inFlightRef: RefObject<boolean>,
  onExit: (result: TripDeletionResult) => void,
) {
  const client = useQueryClient();
  const [state, setState] = useState<TripDeletionState | null>(null);
  const busy = state?.kind === "checking" || state?.kind === "deleting";

  async function readPreview(reason: TripDeletionCheck) {
    setState({ kind: "checking", reason });
    try {
      const { trip, version, cards } = await reloadWorkspace(client, tripId);
      setState({ kind: "confirm", preview: { title: trip.title, version, cardCount: cards.length },
        message: checkMessages[reason] });
    } catch (error) {
      const status = error instanceof WorkspaceRequestError ? error.status : null;
      if (status === 404) {
        setState({ kind: "unavailable" });
        return;
      }
      const message = reason === "unknown"
        ? "삭제 결과를 확인하지 못했습니다. 입력한 내용은 유지됩니다."
        : "최신 여행 정보를 불러오지 못했습니다. 입력한 내용은 유지됩니다.";
      setState({ kind: "check-error", reason, signIn: status === 401,
        message: status === 401 ? signInMessage : message });
    }
  }

  async function check(reason: TripDeletionCheck = "preview") {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      await readPreview(reason);
    } finally {
      inFlightRef.current = false;
    }
  }

  async function confirm() {
    if (inFlightRef.current || state?.kind !== "confirm") return;
    inFlightRef.current = true;
    const { preview } = state;
    setState({ kind: "deleting", preview });
    try {
      await deleteTrip(tripId, preview.version);
    } catch (error) {
      const status = error instanceof WorkspaceRequestError ? error.status : null;
      if (status === 400 || status === 401 || status === 403) {
        setState({ kind: "check-error", reason: "preview", signIn: status === 401,
          message: status === 401 ? signInMessage : "여행을 삭제하지 못했습니다. 입력한 내용은 유지됩니다." });
      } else {
        await readPreview(status === 409 || status === 404 ? "changed" : "unknown");
      }
      return;
    } finally {
      inFlightRef.current = false;
    }
    onExit("deleted");
  }

  const dismiss = useCallback(() => {
    if (!inFlightRef.current) setState(null);
  }, [inFlightRef]);

  return {
    state, busy, dismiss, open: () => check(), confirm,
    retry: () => state?.kind === "check-error" && check(state.reason),
    exitUnavailable: () => state?.kind === "unavailable" && onExit("unavailable"),
  };
}
