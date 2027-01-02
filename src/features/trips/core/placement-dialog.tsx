import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { TripCard, Workspace } from "@/types/trip";
import { signInMessage } from "@/features/auth/data/auth-api";
import { WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace } from "../data/workspace-query";
import { PlacementDialogView } from "../presentation/placement-dialog-view";
import { daysPerPage, tripDayNumber, tripDayPage, tripDays } from "../trip-days";
import { useCardPlacementMutation } from "./use-card-placement-mutation";

type Notice = {
  message: string;
  signIn?: boolean;
  blocked?: boolean;
  verify?: { date: string; conflict: boolean };
};

export function PlacementDialog({ workspace, card, onClose, onPlaced }: {
  workspace: Workspace;
  card: TripCard;
  onClose: () => void;
  onPlaced: (date: string, latest: Workspace, verified: boolean) => void;
}) {
  const originalDate = card.scheduledDate;
  const moving = originalDate !== null;
  const [selection, setSelection] = useState(() => ({ period: tripDays(workspace.trip), version: workspace.version }));
  const [selected, setSelected] = useState("");
  const [page, setPage] = useState(() => {
    const originalDay = selection.period && originalDate ? tripDayNumber(selection.period, originalDate) : null;
    return originalDay === null ? 0 : Math.floor((originalDay - 1) / daysPerPage);
  });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [checking, setChecking] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const inFlight = useRef(false);
  const client = useQueryClient();
  const tripId = workspace.trip.id;
  const mutation = useCardPlacementMutation(tripId);
  const { period, version } = selection;
  const originalDay = period && originalDate ? tripDayNumber(period, originalDate) : null;
  const visiblePage = period ? Math.min(page, Math.ceil(period.count / daysPerPage) - 1) : 0;
  const days = period ? tripDayPage(period, visiblePage) : [];
  const selectedDay = period && selected && selected !== originalDate ? tripDayNumber(period, selected) : null;
  const busy = mutation.isPending || checking;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  async function verifyPlacement(date: string, conflict: boolean) {
    setChecking(true);
    try {
      const latest = await reloadWorkspace(client, tripId);
      const currentCard = latest.cards.find((item) => item.id === card.id);
      const latestPeriod = tripDays(latest.trip);
      const dayNumber = latestPeriod ? tripDayNumber(latestPeriod, date) : null;
      if (currentCard?.scheduledDate === date && dayNumber !== null) {
        onPlaced(date, latest, true);
        return;
      }
      if (!currentCard || currentCard.scheduledDate !== originalDate) {
        setNotice({
          message: moving
            ? "노트의 일정이 변경됐습니다. 최신 노트와 일정을 확인해 주세요."
            : "다른 곳에서 노트를 변경했습니다. 최신 노트와 일정을 확인해 주세요.",
          blocked: true,
        });
        return;
      }

      setSelection({ period: latestPeriod, version: latest.version });
      if (dayNumber === null) {
        setSelected("");
        const originalDay = latestPeriod && originalDate ? tripDayNumber(latestPeriod, originalDate) : null;
        setPage(originalDay === null ? 0 : Math.floor((originalDay - 1) / daysPerPage));
        setNotice({ message: latestPeriod ? "여행 기간이 변경됐습니다. 날짜를 다시 선택해 주세요." : "여행 기간을 먼저 정해 주세요." });
        return;
      }
      setPage(Math.floor((dayNumber - 1) / daysPerPage));
      setNotice({
        message: conflict || version !== latest.version
          ? "다른 곳에서 여행을 변경했습니다. 날짜를 확인하고 다시 시도해 주세요."
          : moving ? "날짜가 변경되지 않았습니다. 날짜를 확인하고 다시 시도해 주세요."
            : "노트가 일정에 추가되지 않았습니다. 날짜를 확인하고 다시 시도해 주세요.",
      });
    } catch (error) {
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        message: signIn ? signInMessage : "이동 결과를 확인하지 못했습니다. 선택한 날짜는 유지됩니다.",
        signIn,
        verify: { date, conflict },
      });
    } finally {
      setChecking(false);
    }
  }

  async function confirmPlacement() {
    if (inFlight.current || !selectedDay || notice?.blocked || notice?.verify) return;
    inFlight.current = true;
    setNotice(null);
    try {
      const latest = await mutation.mutateAsync({ cardId: card.id, scheduledDate: selected, version });
      onPlaced(selected, latest, false);
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 401) {
        setNotice({ message: signInMessage, signIn: true });
      } else if (error instanceof WorkspaceRequestError && error.status === 404 && !moving) {
        setNotice({ message: "일정에 추가할 노트를 찾을 수 없습니다. 여행 노트를 다시 확인해 주세요.", blocked: true });
      } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
        setNotice({
          message: moving
            ? "노트 날짜를 변경하지 못했습니다. 선택한 날짜를 확인하고 다시 시도해 주세요."
            : "노트를 일정에 추가하지 못했습니다. 선택한 날짜를 확인하고 다시 시도해 주세요.",
        });
      } else {
        await verifyPlacement(selected, error instanceof WorkspaceRequestError && error.status === 409);
      }
    } finally {
      inFlight.current = false;
    }
  }

  async function retryVerification() {
    if (inFlight.current || !notice?.verify) return;
    inFlight.current = true;
    try {
      await verifyPlacement(notice.verify.date, notice.verify.conflict);
    } finally {
      inFlight.current = false;
    }
  }

  function closeDialog() {
    if (inFlight.current) return;
    dialog.current?.close();
    onClose();
  }

  return (
    <PlacementDialogView
      dialog={dialog}
      cardTitle={card.title}
      originalDate={originalDate}
      originalDay={originalDay}
      days={days}
      dayCount={period?.count ?? 0}
      page={visiblePage}
      selected={selected}
      selectedDay={selectedDay}
      notice={notice}
      needsVerification={Boolean(notice?.verify)}
      busy={busy}
      confirmLabel={checking ? "이동 결과 확인 중" :
        mutation.isPending ? "저장 중" : moving ? "저장" : "추가"}
      onClose={closeDialog}
      onPageChange={setPage}
      onSelectDate={(date) => { setSelected(date); setNotice(null); }}
      onConfirm={confirmPlacement}
      onVerify={retryVerification}
    />
  );
}
