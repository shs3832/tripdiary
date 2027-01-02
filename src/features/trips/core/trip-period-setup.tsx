import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { TripPeriod, Workspace } from "@/types/trip";
import { signInMessage } from "@/features/auth/data/auth-api";
import { WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import { PeriodChangeConfirmation } from "../presentation/period-change-confirmation";
import paperLayout from "../presentation/paper-trip-layout.module.css";
import { TripPeriodPicker } from "../presentation/trip-period-picker";
import { formatTripPeriod } from "../trip-summary";
import { LogoutButton } from "./logout-button";
import { matchesChanges, submitTripChanges } from "./trip-changes";

type PeriodCheck = { kind: "conflict" } | { kind: "save" | "continue"; period: TripPeriod };
type PeriodReview = { period: TripPeriod; unassignmentCount: number };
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
  const [version, setVersion] = useState(initialVersion);
  const [currentPeriod, setCurrentPeriod] = useState<TripPeriod | null | undefined>(initialPeriod);
  const [confirmation, setConfirmation] = useState<PeriodReview | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<"period" | "logout" | null>(null);
  const inFlight = useRef(false);
  const confirmButton = useRef<HTMLButtonElement>(null);

  async function checkLatest(check: PeriodCheck) {
    try {
      const latest = await reloadWorkspace(client, tripId);
      if (fromCard && !latest.cards.some((card) => card.id === cardId && card.scheduledDate === null)) {
        setNotice({ kind: "blocked", message: "노트 상태가 변경됐습니다. 여행 노트에서 다시 확인해 주세요." });
        return;
      }

      const { startDate, endDate } = latest.trip;
      if (check.kind !== "conflict" && matchesChanges(latest.trip, check.period)) {
        if (isEditing && check.kind === "save") {
          setNotice({
            kind: "review-latest",
            workspace: latest,
            message: "선택한 기간은 저장됐습니다. 최신 노트와 일정을 확인해 주세요.",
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
            ? `변경한 기간이 저장되지 않았습니다. 현재 기간은 ${savedPeriod}입니다. 선택한 날짜로 다시 시도해 주세요.`
            : `여행 정보가 변경됐습니다. 현재 기간은 ${savedPeriod}입니다. 선택한 날짜를 다시 확인해 주세요.`,
        });
        return;
      }
      if (startDate && endDate) {
        setNotice({
          kind: "latest",
          period: { startDate, endDate },
          message: `여행 기간이 ${formatTripPeriod(startDate, endDate)}로 설정됐습니다.`,
        });
        return;
      }

      setVersion(latest.version);
      setNotice({
        kind: "error",
        message: check.kind === "save"
          ? "여행 기간이 저장되지 않았습니다. 선택한 날짜를 확인하고 다시 설정해 주세요."
          : "여행 정보가 변경됐습니다. 선택한 날짜를 확인하고 다시 설정해 주세요.",
      });
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 404) {
        setNotice({ kind: "blocked", message: "여행을 찾을 수 없습니다. 이전 화면으로 돌아가 주세요." });
        return;
      }
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        kind: "verify",
        check,
        signIn,
        message: signIn ? signInMessage : check.kind === "save"
          ? "저장 여부를 확인하지 못했습니다. 선택한 날짜는 유지됩니다."
          : "최신 여행 기간을 불러오지 못했습니다. 선택한 날짜는 유지됩니다.",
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

  async function savePeriod(period: TripPeriod, confirmedCount?: number) {
    setNotice(null);
    const result = await submitTripChanges(client, tripId, version, period, confirmedCount);
    if (result.kind === "saved") {
      onComplete(result.workspace);
      return;
    }
    setConfirmation(null);
    if (result.kind === "confirm") {
      if (isEditing) setConfirmation({ period, unassignmentCount: result.count });
      else setNotice({ kind: "blocked", message: "이 기간을 설정하면 일부 일정이 여행 노트로 이동합니다. 기존 일정을 확인해 주세요." });
    } else if (result.kind === "conflict") {
      await checkLatest({ kind: "conflict" });
    } else if (result.kind === "unknown") {
      await checkLatest({ kind: "save", period });
    } else if (result.status === 401) {
      setNotice({ kind: "error", signIn: true, message: signInMessage });
    } else if (result.status === 404) {
      setNotice({ kind: "blocked", message: "여행을 찾을 수 없습니다. 이전 화면으로 돌아가 주세요." });
    } else if (result.status === 400 || result.status === 403) {
      setNotice({ kind: "error", message: "여행 기간을 저장하지 못했습니다. 선택한 날짜를 확인해 주세요." });
    } else {
      setNotice({ kind: "error", message: "여행 기간을 확인하지 못했습니다. 선택한 날짜로 다시 시도해 주세요." });
    }
  }

  function confirmPeriod(period: TripPeriod | null) {
    if (!period || confirmationBlocked || confirmation) return;
    void run(() => savePeriod(period));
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
        label: fromCard ? "설정된 기간으로 일정에 추가" : "설정된 기간으로 일정 보기",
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
        appearance="paper"
        period={initialPeriod ?? null}
        currentPeriod={currentPeriod}
        backLabel={fromCard ? "여행 노트" : "일정"}
        confirmLabel={isEditing ? "기간 변경" : "날짜 선택 완료"}
        confirmButtonRef={confirmButton}
        busy={pending === "period"}
        disabled={pending === "logout"}
        confirmationBlocked={confirmationBlocked}
        feedback={feedback}
        renderLogout={needsSignIn ? undefined : (hasDateDraft) => (
          <LogoutButton
            buttonClassName={paperLayout.logoutButton}
            disabled={pending === "period"}
            confirmSignOut={() => !inFlight.current}
            hasDraft={hasQuickDraft || hasDateDraft}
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
          previous={currentPeriod ?? null}
          period={confirmation.period}
          count={confirmation.unassignmentCount}
          busy={pending === "period"}
          onCancel={() => {
            setConfirmation(null);
            confirmButton.current?.focus();
          }}
          onConfirm={() => void run(() => savePeriod(confirmation.period, confirmation.unassignmentCount))}
        />
      )}
    </>
  );
}
