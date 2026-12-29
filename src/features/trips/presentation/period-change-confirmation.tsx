import { useEffect, useId, useRef } from "react";
import { PaperButton } from "@/components/paper-button";
import paperDialog from "@/components/paper-dialog.module.css";
import type { TripDates } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import styles from "./period-change-confirmation.module.css";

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
    <dialog ref={dialog} className={paperDialog.dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); cancel(); }}>
      <h2 id={titleId}>여행 기간을 변경하시겠습니까?</h2>
      <p className={paperDialog.context}>{formatTripPeriod(period.startDate, period.endDate)}</p>
      <p id={descriptionId} className={styles.impact}>
        {period.startDate ? "변경된 기간에 포함되지 않는 " : "날짜가 지정된 "}
        <strong>일정 {count}개</strong>는 여행 노트로 이동합니다.
      </p>
      <div className={paperDialog.actions}>
        <PaperButton variant="secondary" disabled={busy} onClick={cancel}>취소</PaperButton>
        <PaperButton disabled={busy} loading={busy} onClick={onConfirm}>
          {busy ? "저장 중" : confirmLabel}
        </PaperButton>
      </div>
    </dialog>
  );
}
