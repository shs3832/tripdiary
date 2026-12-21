import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { TripPeriod, Workspace } from "@/types/trip";
import { signInMessage } from "../data/auth-api";
import { previewTripPeriod, saveTripPeriod, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { TripPeriodPicker } from "../presentation/trip-period-picker";
import { formatTripPeriod } from "../trip-summary";
import { LogoutButton } from "./logout-button";

type PeriodCheck = { kind: "conflict" } | { kind: "save" | "continue"; period: TripPeriod };
type Notice =
  | { kind: "error" | "blocked"; message: string; signIn?: boolean }
  | { kind: "verify"; check: PeriodCheck; message: string; signIn: boolean }
  | { kind: "latest"; period: TripPeriod; message: string };

export function TripPeriodSetup({ tripId, cardId, initialVersion, hasQuickDraft, onCancel, onComplete, onSignedOut }: {
  tripId: string;
  cardId?: string;
  initialVersion: string;
  hasQuickDraft: boolean;
  onCancel: () => void;
  onComplete: (workspace: Workspace) => void;
  onSignedOut: () => void;
}) {
  const fromCard = cardId !== undefined;
  const client = useQueryClient();
  const { queryKey } = workspaceQuery(tripId);
  const [version, setVersion] = useState(initialVersion);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<"period" | "logout" | null>(null);
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ period, version }: { period: TripPeriod; version: string }) =>
      saveTripPeriod(tripId, period, version),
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
      if (startDate && endDate) {
        if (check.kind !== "conflict" && check.period.startDate === startDate && check.period.endDate === endDate) {
          onComplete(latest);
          return;
        }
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

  function confirmPeriod(period: TripPeriod | null) {
    if (!period || confirmationBlocked) return;
    void run(async () => {
      setNotice(null);
      let attemptedSave = false;
      try {
        const preview = await previewTripPeriod(tripId, period);
        if (preview.version !== version) {
          await checkLatest({ kind: "conflict" });
          return;
        }
        if (preview.unassignmentCount > 0) {
          setNotice({ kind: "blocked", message: "이 기간을 설정하면 일정에서 빠질 카드가 있어요. 기존 일정을 확인해 주세요." });
          return;
        }

        attemptedSave = true;
        const latest = await mutation.mutateAsync({ period, version: preview.version });
        onComplete(latest);
      } catch (error) {
        if (error instanceof WorkspaceRequestError && error.status === 409) {
          await checkLatest({ kind: "conflict" });
        } else if (error instanceof WorkspaceRequestError && error.status === 401) {
          setNotice({ kind: "error", signIn: true, message: signInMessage });
        } else if (error instanceof WorkspaceRequestError && error.status === 404) {
          setNotice({ kind: "blocked", message: "여행을 찾을 수 없어요. 이전 화면으로 돌아가 주세요." });
        } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
          setNotice({ kind: "error", message: "여행 기간을 설정할 수 없어요. 선택한 날짜를 확인해 주세요." });
        } else if (attemptedSave) {
          await checkLatest({ kind: "save", period });
        } else {
          setNotice({ kind: "error", message: "여행 기간을 확인하지 못했어요. 선택한 날짜로 다시 시도해 주세요." });
        }
      }
    });
  }

  let feedback;
  if (notice?.kind === "latest") {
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
    <TripPeriodPicker
      period={null}
      backLabel={fromCard ? "여행 노트" : "일정"}
      confirmLabel="이 기간으로 설정"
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
  );
}
