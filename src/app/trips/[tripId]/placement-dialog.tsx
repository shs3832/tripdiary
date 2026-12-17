import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { DaysPagination } from "./trip-schedule";
import { daysPerPage, tripDayNumber, tripDayPage, tripDays } from "./trip-days";
import styles from "./trip-schedule.module.css";
import {
  placeCard, reloadWorkspace, signInMessage, type TripCard, type Workspace, workspaceQuery, WorkspaceRequestError,
} from "./workspace-query";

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
  onPlaced: (dayNumber: number) => void;
}) {
  const [selection, setSelection] = useState(() => ({ period: tripDays(workspace.trip), version: workspace.version }));
  const [selected, setSelected] = useState("");
  const [page, setPage] = useState(0);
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
  const selectedDay = period && selected ? tripDayNumber(period, selected) : null;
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
        onPlaced(dayNumber);
        return;
      }
      if (!currentCard || currentCard.scheduledDate !== null) {
        setNotice({ message: "이 카드의 상태가 다른 곳에서 변경됐어요. 최신 노트와 일정을 확인해 주세요.", blocked: true });
        return;
      }

      setSelection({ period: latestPeriod, version: latest.version });
      if (dayNumber === null) {
        setSelected("");
        setPage(0);
        setNotice({ message: latestPeriod ? "여행 기간이 변경됐어요. 날짜를 다시 선택해 주세요." : "여행 기간을 먼저 정해 주세요." });
        return;
      }
      setPage(Math.floor((dayNumber - 1) / daysPerPage));
      setNotice({
        message: conflict || version !== latest.version
          ? "이 여행이 다른 곳에서 변경됐어요. 선택한 날짜를 확인하고 다시 저장해 주세요."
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

  async function confirmPlacement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !selectedDay || notice?.blocked || notice?.verify) return;
    inFlight.current = true;
    setNotice(null);
    try {
      await mutation.mutateAsync({ date: selected, version });
      onPlaced(selectedDay);
    } catch (error) {
      if (error instanceof WorkspaceRequestError && error.status === 401) {
        setNotice({ message: signInMessage, signIn: true });
      } else if (error instanceof WorkspaceRequestError && error.status === 404) {
        setNotice({ message: "배치할 카드를 찾을 수 없어요. 여행 노트를 다시 확인해 주세요.", blocked: true });
      } else if (error instanceof WorkspaceRequestError && (error.status === 400 || error.status === 403)) {
        setNotice({ message: "카드를 배치하지 못했어요. 선택한 날짜를 확인하고 다시 시도해 주세요." });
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
    <dialog
      className={styles.sheet}
      aria-labelledby="placement-title"
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); closeDialog(); }}
    >
      <div className={styles.grip} aria-hidden="true" />
      <header className={styles.sheetHeader}>
        <h2 id="placement-title">일정에 배치</h2>
        <button type="button" aria-label="닫기" className={styles.close} disabled={busy} onClick={closeDialog} />
      </header>
      <p className={styles.caption}>선택한 카드</p>
      <p className={styles.selectedCard}>{card.title}</p>
      <form className={styles.placementForm} onSubmit={confirmPlacement}>
        {period && (
          <fieldset className={styles.dateOptions} disabled={busy || notice?.blocked || Boolean(notice?.verify)}>
            <legend>배치할 날짜를 선택하세요.</legend>
            <DaysPagination count={period.count} page={visiblePage} onChange={setPage} />
            {days.map((day) => (
              <label className={styles.dateOption} key={day.date}>
                <input type="radio" name="placement-date" value={day.date} checked={selected === day.date} onChange={() => {
                  setSelected(day.date);
                  setNotice(null);
                }} />
                <span><small>DAY {day.number}</small><strong>{day.label}</strong></span>
              </label>
            ))}
            {selectedDay && !days.some((day) => day.date === selected) && (
              <p className={styles.caption}>현재 선택은 DAY {selectedDay}입니다.</p>
            )}
          </fieldset>
        )}
        {notice && (
          <div className={styles.notice}>
            <p role="alert">{notice.message}</p>
            {notice.signIn && <Link href="/login" target="_blank" rel="noopener noreferrer">새 탭에서 로그인</Link>}
            {notice.verify && (
              <button type="button" className={styles.secondary} disabled={busy} onClick={retryVerification}>배치 상태 다시 확인</button>
            )}
          </div>
        )}
        <button type="submit" className={styles.confirm} disabled={!selectedDay || busy || notice?.blocked || Boolean(notice?.verify)}>
          {checking ? "배치 상태 확인 중…" : mutation.isPending ? "배치하는 중…" : "선택"}
        </button>
        <button type="button" className={styles.cancel} disabled={busy} onClick={closeDialog}>취소</button>
      </form>
    </dialog>
  );
}
