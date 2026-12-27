import { useEffect, useId, useRef } from "react";
import paperButton from "@/components/paper-button.module.css";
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
      <h2 id={titleId}>여행 기간을 변경할까요?</h2>
      <p className={paperDialog.context}>{formatTripPeriod(period.startDate, period.endDate)}</p>
      <p id={descriptionId} className={styles.impact}>
        <strong>카드 {count}장이 여행 노트의</strong>{" "}미배정 목록으로 돌아가요.
      </p>
      <div className={paperDialog.actions}>
        <button type="button" className={paperButton.secondary} disabled={busy} onClick={cancel}>취소</button>
        <button type="button" className={paperButton.primary} disabled={busy}
          data-loading={busy || undefined} onClick={onConfirm}>
          {busy && <span className={`${paperButton.icon} ${paperButton.loadingIcon}`} aria-hidden="true" />}
          {busy ? "저장 중…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
