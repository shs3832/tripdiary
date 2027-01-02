import { useEffect, useId, useRef } from "react";
import { PaperButton } from "@/components/paper-button";
import paperDialog from "@/components/paper-dialog.module.css";
import type { TripDates, TripSummary } from "@/types/trip";
import { formatTripSchedulePeriod } from "../trip-days";
import styles from "./period-change-confirmation.module.css";

export function PeriodChangeConfirmation({ previous, period, count, busy, confirmLabel = "기간 변경", onCancel, onConfirm }: {
  previous: Pick<TripSummary, "startDate" | "endDate"> | null;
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
      <div id={descriptionId}>
        <dl className={styles.periods}>
          <div><dt>기존</dt><dd>{formatTripSchedulePeriod(previous?.startDate ?? null, previous?.endDate ?? null)}</dd></div>
          <div><dt>변경</dt><dd><strong>{formatTripSchedulePeriod(period.startDate, period.endDate)}</strong></dd></div>
        </dl>
        {count > 0 && <p className={styles.impact}><strong>일정 {count}개</strong>가 여행 노트로 이동합니다.</p>}
      </div>
      <div className={paperDialog.actions}>
        <PaperButton variant="secondary" disabled={busy} onClick={cancel}>취소</PaperButton>
        <PaperButton disabled={busy} loading={busy} onClick={onConfirm}>
          {busy ? "저장 중" : confirmLabel}
        </PaperButton>
      </div>
    </dialog>
  );
}
