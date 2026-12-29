import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { signInMessage } from "@/features/auth/data/auth-api";
import { createCard, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import type { QuickCardSubmission } from "../workspace-types";
import { useWorkspaceUi } from "./workspace-provider";
import { submitCreation, type CreationRequest } from "./creation-request";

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
  const pendingRequest = useRef<CreationRequest | null>(null);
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
        setSubmission({ status: "retry-refresh", signIn: true, message: "저장은 완료됐지만 목록을 불러오지 못했습니다. " + signInMessage });
      } else {
        setSubmission({ status: "retry-refresh", message: "저장은 완료됐지만 목록을 불러오지 못했습니다." });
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

    inFlight.current = true;
    onSaveStart();
    setSubmission({ status: "saving" });
    try {
      const result = await submitCreation(pendingRequest.current, JSON.stringify({ title: trimmedTitle }),
        (request) => createCard(tripId, request));
      pendingRequest.current = result.pending;
      if (result.kind === "check") {
        setSubmission({ status: "blocked", message: "여행 노트를 다시 열어 노트가 추가됐는지 확인해 주세요." });
        return;
      }
      if (result.kind === "unknown") {
        setSubmission({
          status: "retry-save", lockEdits: true,
          message: "저장 여부를 확인하지 못했습니다. 같은 내용으로 다시 시도해 주세요.",
        });
        return;
      }
      const { status, titleError } = result.response;
      if (status === 201) {
        setTitle("");
        await refreshAfterSave();
        return;
      }
      if (status === 401) {
        setSubmission({ status: "retry-save", signIn: true, message: signInMessage, lockEdits: Boolean(result.pending) });
        return;
      }
      if (status === 404) {
        setTripMissing(true);
        return;
      }
      if (status === 400 || status === 403) {
        const message = titleError ?? (status === 400
          ? "입력한 내용을 확인해 주세요."
          : "현재 주소에서 노트를 추가할 수 없습니다.");
        if (result.pending) {
          setSubmission({ status: "retry-save", message, lockEdits: true });
        } else {
          setSubmission({ status: "input-error", message, fieldError: titleError !== undefined });
        }
        return;
      }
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
