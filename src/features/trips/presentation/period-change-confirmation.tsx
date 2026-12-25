import { useEffect, useId, useRef } from "react";
import type { TripDates } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import styles from "./trip-form.module.css";

export function PeriodChangeConfirmation({ period, count, busy, confirmLabel = "기간 변경", onCancel, onConfirm }: {
  period: TripDates;
  count: number;
  confirmLabel?: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  function cancel() {
    if (busy) return;
    dialog.current?.close();
    onCancel();
  }

  return (
    <dialog ref={dialog} className={styles.periodDialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); cancel(); }}>
      <h2 id={titleId}>여행 기간을 변경할까요?</h2>
      <p>{formatTripPeriod(period.startDate, period.endDate)}</p>
      <p id={descriptionId}>카드 {count}장이 여행 노트의 미배정 목록으로 돌아가요.</p>
      <div className={styles.periodDialogActions}>
        <button type="button" disabled={busy} onClick={cancel}>취소</button>
        <button type="button" disabled={busy} onClick={onConfirm}>{busy ? "저장 중…" : confirmLabel}</button>
      </div>
    </dialog>
  );
}
