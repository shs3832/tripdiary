import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { TripCard, Workspace } from "@/types/trip";
import { signInMessage } from "../data/auth-api";
import { placeCard, WorkspaceRequestError } from "../data/workspace-api";
import { reloadWorkspace, workspaceQuery } from "../data/workspace-query";
import { PlacementDialogView } from "../presentation/placement-dialog-view";
import { daysPerPage, tripDayNumber, tripDayPage, tripDays } from "../trip-days";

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
  const { queryKey } = workspaceQuery(tripId);
  const mutation = useMutation({
    mutationFn: ({ date, version }: { date: string; version: string }) =>
      placeCard(tripId, card.id, version, date),
    networkMode: "always",
    onMutate: () => client.cancelQueries({ queryKey, exact: true }),
    onSuccess: (latest) => client.setQueryData(queryKey, latest),
  });
  const { period, version } = selection;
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
            ? "이 카드의 배치 상태가 바뀌었어요. 최신 노트와 일정을 확인해 주세요."
            : "이 카드의 상태가 다른 곳에서 변경됐어요. 최신 노트와 일정을 확인해 주세요.",
          blocked: true,
        });
        return;
      }

      setSelection({ period: latestPeriod, version: latest.version });
      if (dayNumber === null) {
        setSelected("");
        const originalDay = latestPeriod && originalDate ? tripDayNumber(latestPeriod, originalDate) : null;
        setPage(originalDay === null ? 0 : Math.floor((originalDay - 1) / daysPerPage));
        setNotice({ message: latestPeriod ? "여행 기간이 변경됐어요. 날짜를 다시 선택해 주세요." : "여행 기간을 먼저 정해 주세요." });
        return;
      }
      setPage(Math.floor((dayNumber - 1) / daysPerPage));
      setNotice({
        message: conflict || version !== latest.version
          ? "이 여행이 다른 곳에서 변경됐어요. 선택한 날짜를 확인하고 다시 저장해 주세요."
          : moving ? "날짜 변경이 반영되지 않았어요. 선택한 날짜를 확인하고 다시 저장해 주세요."
            : "배치된 카드를 확인하지 못했어요. 날짜를 확인하고 다시 선택해 주세요.",
      });
    } catch (error) {
      const signIn = error instanceof WorkspaceRequestError && error.status === 401;
      setNotice({
        message: signIn ? signInMessage : "배치 상태를 불러오지 못했어요. 선택한 날짜를 유지했어요.",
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
      const latest = await mutation.mutateAsync({ date: selected, version });
      onPlaced(selected, latest, false);
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 401) {
        setNotice({ message: signInMessage, signIn: true });
      } else if (error instanceof WorkspaceRequestError && error.status === 404 && !moving) {
        setNotice({ message: "배치할 카드를 찾을 수 없어요. 여행 노트를 다시 확인해 주세요.", blocked: true });
      } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
        setNotice({
          message: moving
            ? "카드 날짜를 변경하지 못했어요. 선택한 날짜를 확인하고 다시 시도해 주세요."
            : "카드를 배치하지 못했어요. 선택한 날짜를 확인하고 다시 시도해 주세요.",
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
      days={days}
      dayCount={period?.count ?? 0}
      page={visiblePage}
      selected={selected}
      selectedDay={selectedDay}
      notice={notice}
      needsVerification={Boolean(notice?.verify)}
      busy={busy}
      confirmLabel={checking ? "배치 상태 확인 중…" :
        mutation.isPending ? (moving ? "저장 중…" : "배치하는 중…") : (moving ? "저장" : "선택")}
      onClose={closeDialog}
      onPageChange={setPage}
      onSelectDate={(date) => { setSelected(date); setNotice(null); }}
      onConfirm={confirmPlacement}
      onVerify={retryVerification}
    />
  );
}
