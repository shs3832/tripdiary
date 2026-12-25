import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { TripPeriod, Workspace } from "@/types/trip";
import { signInMessage } from "../data/auth-api";
import { previewTripPeriod, saveTripSettings, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { PeriodChangeConfirmation } from "../presentation/period-change-confirmation";
import { TripPeriodPicker } from "../presentation/trip-period-picker";
import { formatTripPeriod } from "../trip-summary";
import { LogoutButton } from "./logout-button";

type PeriodCheck = { kind: "conflict" } | { kind: "save" | "continue"; period: TripPeriod };
type PeriodReview = { period: TripPeriod; version: string; unassignmentCount: number };
type Notice =
  | { kind: "error" | "blocked"; message: string; signIn?: boolean }
  | { kind: "verify"; check: PeriodCheck; message: string; signIn: boolean }
  | { kind: "review-latest"; workspace: Workspace; message: string }
  | { kind: "latest"; period: TripPeriod; message: string };

export function TripPeriodSetup({ tripId, cardId, initialPeriod, initialVersion, hasQuickDraft, onCancel, onComplete, onSignedOut }: {
  tripId: string;
  cardId?: string;
  initialPeriod?: TripPeriod;
  initialVersion: string;
  hasQuickDraft: boolean;
  onCancel: () => void;
  onComplete: (workspace: Workspace) => void;
  onSignedOut: () => void;
}) {
  const fromCard = cardId !== undefined;
  const isEditing = initialPeriod !== undefined;
  const client = useQueryClient();
  const { queryKey } = workspaceQuery(tripId);
  const [version, setVersion] = useState(initialVersion);
  const [currentPeriod, setCurrentPeriod] = useState<TripPeriod | null | undefined>(initialPeriod);
  const [confirmation, setConfirmation] = useState<PeriodReview | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<"period" | "logout" | null>(null);
  const inFlight = useRef(false);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const mutation = useMutation({
    mutationFn: ({ period, version, unassignmentCount }: PeriodReview) =>
      saveTripSettings(tripId, period, version, unassignmentCount || undefined),
    networkMode: "always",
    onMutate: () => client.cancelQueries({ queryKey, exact: true }),
    onSuccess: (workspace) => client.setQueryData(queryKey, workspace),
  });

  async function checkLatest(check: PeriodCheck) {
    try {
      const latest = await reloadWorkspace(client, tripId);
      if (fromCard && !latest.cards.some((card) => card.id === cardId && card.scheduledDate === null)) {
        setNotice({ kind: "blocked", message: "카드 상태가 바뀌었어요. 여행 노트에서 다시 확인해 주세요." });
        return;
      }

      const { startDate, endDate } = latest.trip;
      if (check.kind !== "conflict" && check.period.startDate === startDate && check.period.endDate === endDate) {
        if (isEditing && check.kind === "save") {
          setNotice({
            kind: "review-latest",
            workspace: latest,
            message: "저장 응답을 받지 못했어요. 최신 일정에 선택한 기간이 반영돼 있어요. 일정과 카드 상태를 확인해 주세요.",
          });
        } else {
          onComplete(latest);
        }
        return;
      }
      if (isEditing) {
        setVersion(latest.version);
        setCurrentPeriod(startDate && endDate ? { startDate, endDate } : null);
        const savedPeriod = formatTripPeriod(startDate, endDate);
        setNotice({
          kind: "error",
          message: check.kind === "save"
            ? `변경한 기간이 반영되지 않았어요. 현재 기간은 ${savedPeriod}입니다. 선택한 날짜로 다시 시도할 수 있어요.`
            : `여행 정보가 바뀌었어요. 현재 기간은 ${savedPeriod}입니다. 선택한 날짜를 다시 확인해 주세요.`,
        });
        return;
      }
      if (startDate && endDate) {
        setNotice({
          kind: "latest",
          period: { startDate, endDate },
          message: `여행 기간이 ${formatTripPeriod(startDate, endDate)}로 설정됐어요.`,
        });
        return;
      }

      setVersion(latest.version);
      setNotice({
        kind: "error",
        message: check.kind === "save"
          ? "여행 기간이 저장되지 않았어요. 선택한 날짜를 확인하고 다시 설정해 주세요."
          : "여행 정보가 바뀌었어요. 선택한 날짜를 확인하고 다시 설정해 주세요.",
      });
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 404) {
        setNotice({ kind: "blocked", message: "여행을 찾을 수 없어요. 이전 화면으로 돌아가 주세요." });
        return;
      }
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        kind: "verify",
        check,
        signIn,
        message: signIn ? signInMessage : "저장된 여행 기간을 확인하지 못했어요. 선택한 날짜는 그대로예요.",
      });
    }
  }

  async function run(task: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending("period");
    try {
      await task();
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  const confirmationBlocked = notice !== null && notice.kind !== "error";
  const needsSignIn = notice !== null && "signIn" in notice && notice.signIn;

  async function handleRequestError(error: unknown, attemptedPeriod?: TripPeriod) {
    if (error instanceof WorkspaceRequestError && error.status === 409) {
      await checkLatest({ kind: "conflict" });
    } else if (error instanceof WorkspaceRequestError && error.status === 401) {
      setNotice({ kind: "error", signIn: true, message: signInMessage });
    } else if (error instanceof WorkspaceRequestError && error.status === 404) {
      setNotice({ kind: "blocked", message: "여행을 찾을 수 없어요. 이전 화면으로 돌아가 주세요." });
    } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
      setNotice({ kind: "error", message: "여행 기간을 저장할 수 없어요. 선택한 날짜를 확인해 주세요." });
    } else if (attemptedPeriod) {
      await checkLatest({ kind: "save", period: attemptedPeriod });
    } else {
      setNotice({ kind: "error", message: "여행 기간을 확인하지 못했어요. 선택한 날짜로 다시 시도해 주세요." });
    }
  }

  async function saveReviewedPeriod(review: PeriodReview) {
    try {
      const latest = await mutation.mutateAsync(review);
      onComplete(latest);
    } catch (error) {
      setConfirmation(null);
      await handleRequestError(error, review.period);
    }
  }

  function confirmPeriod(period: TripPeriod | null) {
    if (!period || confirmationBlocked || confirmation) return;
    void run(async () => {
      setNotice(null);
      try {
        const preview = await previewTripPeriod(tripId, period);
        if (preview.version !== version) {
          await checkLatest({ kind: "conflict" });
          return;
        }
        const review = { period, ...preview };
        if (preview.unassignmentCount > 0) {
          if (isEditing) setConfirmation(review);
          else setNotice({ kind: "blocked", message: "이 기간을 설정하면 일정에서 빠질 카드가 있어요. 기존 일정을 확인해 주세요." });
          return;
        }

        await saveReviewedPeriod(review);
      } catch (error) {
        await handleRequestError(error);
      }
    });
  }

  let feedback;
  if (notice?.kind === "review-latest") {
    feedback = {
      message: notice.message,
      action: { label: "최신 일정 보기", onClick: () => onComplete(notice.workspace) },
    };
  } else if (notice?.kind === "latest") {
    feedback = {
      message: notice.message,
      action: {
        label: fromCard ? "설정된 기간으로 배치하기" : "설정된 기간으로 일정 보기",
        onClick: () => void run(() => checkLatest({ kind: "continue", period: notice.period })),
      },
    };
  } else if (notice?.kind === "verify") {
    feedback = {
      message: notice.message,
      signIn: notice.signIn,
      action: { label: "기간 다시 확인", onClick: () => void run(() => checkLatest(notice.check)) },
    };
  } else if (notice) {
    feedback = { message: notice.message, signIn: notice.signIn };
  }

  return (
    <>
      <TripPeriodPicker
        period={initialPeriod ?? null}
        currentPeriod={currentPeriod}
        backLabel={fromCard ? "여행 노트" : "일정"}
        confirmLabel={isEditing ? "이 기간으로 변경" : "이 기간으로 설정"}
        confirmButtonRef={confirmButton}
        busy={pending === "period"}
        disabled={pending === "logout"}
        confirmationBlocked={confirmationBlocked}
        feedback={feedback}
        renderLogout={needsSignIn ? undefined : (hasDateDraft) => (
          <LogoutButton
            disabled={pending === "period"}
            confirmSignOut={() => !inFlight.current && (
              !(hasQuickDraft || hasDateDraft) || window.confirm("입력한 내용을 저장하지 않고 로그아웃할까요?")
            )}
            onPendingChange={(isPending) => {
              inFlight.current = isPending;
              setPending(isPending ? "logout" : null);
            }}
            onSignedOut={onSignedOut}
          />
        )}
        onCancel={() => { if (!inFlight.current) onCancel(); }}
        onConfirm={confirmPeriod}
      />
      {confirmation && (
        <PeriodChangeConfirmation
          period={confirmation.period}
          count={confirmation.unassignmentCount}
          busy={pending === "period"}
          onCancel={() => {
            setConfirmation(null);
            confirmButton.current?.focus();
          }}
          onConfirm={() => void run(() => saveReviewedPeriod(confirmation))}
        />
      )}
    </>
  );
}
