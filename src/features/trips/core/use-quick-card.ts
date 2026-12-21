import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { signInMessage } from "../data/auth-api";
import { createCard, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import type { QuickCardSubmission } from "../workspace-types";
import { useWorkspaceUi } from "./workspace-provider";

const retryWindow = 24 * 60 * 60 * 1000;

export function useQuickCard({ tripId, workspaceActionOpen, onSaveStart }: {
  tripId: string;
  workspaceActionOpen: boolean;
  onSaveStart: () => void;
}) {
  const queryClient = useQueryClient();
  const title = useWorkspaceUi((state) => state.quickTitle);
  const setTitle = useWorkspaceUi((state) => state.setQuickTitle);
  const [submission, setSubmission] = useState<QuickCardSubmission>({ status: "idle" });
  const [tripMissing, setTripMissing] = useState(false);
  const pendingRequest = useRef<{ key: string; body: string; startedAt: number } | null>(null);
  const inFlight = useRef(false);
  const hasRequestInFlight = useCallback(() => inFlight.current, []);

  const canSubmit = submission.status === "idle" || submission.status === "added" ||
    submission.status === "input-error" || submission.status === "retry-save";
  const canOpenEditor = submission.status !== "saving" && submission.status !== "refreshing" &&
    !(submission.status === "retry-save" && submission.lockEdits);

  useEffect(() => {
    if (submission.status !== "added") return;
    const timer = window.setTimeout(() => setSubmission({ status: "idle" }), 4000);
    return () => window.clearTimeout(timer);
  }, [submission.status]);

  async function refreshAfterSave() {
    setSubmission({ status: "refreshing" });
    try {
      await reloadWorkspace(queryClient, tripId);
      setSubmission({ status: "added" });
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 401) {
        setSubmission({ status: "retry-refresh", signIn: true, message: "카드를 저장했어요. " + signInMessage });
      } else {
        setSubmission({ status: "retry-refresh", message: "카드는 저장했지만 목록을 불러오지 못했어요." });
      }
    }
  }

  async function retryRefresh() {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await refreshAfterSave();
    } finally {
      inFlight.current = false;
    }
  }

  async function addCard() {
    const trimmedTitle = title.trim();
    if (inFlight.current || workspaceActionOpen || !canSubmit || !trimmedTitle) return;

    const previousRequest = pendingRequest.current;
    if (previousRequest && Date.now() - previousRequest.startedAt >= retryWindow) {
      setSubmission({ status: "blocked", message: "여행 노트를 다시 열어 카드가 추가됐는지 확인해 주세요." });
      return;
    }
    const request = previousRequest ?? {
      key: crypto.randomUUID(), body: JSON.stringify({ title: trimmedTitle }), startedAt: Date.now(),
    };

    inFlight.current = true;
    onSaveStart();
    setSubmission({ status: "saving" });
    try {
      const { status, titleError } = await createCard(tripId, request);
      if (status === 201) {
        pendingRequest.current = null;
        setTitle("");
        await refreshAfterSave();
        return;
      }
      if (status === 401) {
        setSubmission({ status: "retry-save", signIn: true, message: signInMessage, lockEdits: Boolean(previousRequest) });
        return;
      }
      if (status === 404) {
        setTripMissing(true);
        return;
      }
      if (status === 409) {
        setSubmission({ status: "blocked", message: "여행 노트를 다시 열어 카드가 추가됐는지 확인해 주세요." });
        return;
      }
      if (status === 400 || status === 403) {
        const message = titleError ?? (status === 400
          ? "입력한 내용을 확인해 주세요."
          : "현재 주소에서 카드를 추가할 수 없어요.");
        if (previousRequest) {
          setSubmission({ status: "retry-save", message, lockEdits: true });
        } else {
          setSubmission({ status: "input-error", message, fieldError: titleError !== undefined });
        }
        return;
      }
      throw new Error("Could not confirm card creation");
    } catch {
      pendingRequest.current = request;
      setSubmission({
        status: "retry-save",
        message: "저장 결과를 확인하지 못했어요. 같은 내용으로 다시 시도해 주세요.",
        lockEdits: true,
      });
    } finally {
      inFlight.current = false;
    }
  }

  function changeTitle(nextTitle: string) {
    setTitle(nextTitle);
    if (submission.status === "input-error") setSubmission({ status: "idle" });
  }

  return {
    form: { title, submission, canSubmit, changeTitle, addCard, retryRefresh },
    tripMissing,
    added: submission.status === "added",
    canOpenEditor,
    canPlace: canOpenEditor && submission.status !== "retry-refresh",
    hasRequestInFlight,
  };
}
