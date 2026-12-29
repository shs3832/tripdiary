import { type RefObject, useEffect, useRef } from "react";
import { PaperButton, PaperIconButton } from "@/components/paper-button";
import paperDialog from "@/components/paper-dialog.module.css";
import { formatTripWeekday, type tripDayPage } from "../trip-days";
import { DaysPagination } from "./days-pagination";
import { TripSignInLink } from "./trip-sign-in-link";
import styles from "./trip-schedule.module.css";

type PlacementDialogViewProps = {
  dialog: RefObject<HTMLDialogElement | null>;
  cardTitle: string;
  originalDate: string | null;
  days: ReturnType<typeof tripDayPage>;
  dayCount: number;
  page: number;
  selected: string;
  selectedDay: number | null;
  notice: { message: string; signIn?: boolean; blocked?: boolean } | null;
  needsVerification: boolean;
  busy: boolean;
  confirmLabel: string;
  onClose: () => void;
  onPageChange: (page: number) => void;
  onSelectDate: (date: string) => void;
  onConfirm: () => Promise<void>;
  onVerify: () => Promise<void>;
};

export function PlacementDialogView({
  dialog, cardTitle, originalDate, days, dayCount, page, selected, selectedDay, notice, needsVerification, busy,
  confirmLabel, onClose, onPageChange, onSelectDate, onConfirm, onVerify,
}: PlacementDialogViewProps) {
  const moving = originalDate !== null;
  const confirmDisabled = !selectedDay || busy || notice?.blocked || needsVerification;
  const confirm = useRef<HTMLButtonElement>(null);
  const verify = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!moving || !notice || busy) return;
    if (needsVerification) verify.current?.focus();
    else if (!confirmDisabled) confirm.current?.focus();
    else close.current?.focus();
  }, [busy, confirmDisabled, moving, needsVerification, notice]);

  return (
    <dialog
      className={styles.sheet}
      aria-labelledby="placement-title"
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <form className={styles.placementForm} onSubmit={(event) => { event.preventDefault(); void onConfirm(); }}>
        <div className={styles.sheetTop}>
          <div className={styles.grip} aria-hidden="true" />
          <header className={styles.sheetHeader}>
            <h2 id="placement-title">{moving ? "날짜 변경" : "일정에 추가"}</h2>
            <PaperIconButton variant="plain" aria-label="닫기" className={styles.close} ref={close} disabled={busy} onClick={onClose} />
          </header>
        </div>
        <div className={styles.placementBody}>
          <p className={styles.placementCaption}>선택한 노트</p>
          <p className={styles.selectedCard}>{cardTitle}</p>
          {dayCount > 0 && (
            <fieldset className={styles.dateOptions} disabled={busy || notice?.blocked || needsVerification}>
              <legend>{moving ? "옮길 날짜를 선택하세요." : "추가할 날짜를 선택하세요."}</legend>
              <DaysPagination count={dayCount} page={page} onChange={onPageChange} />
              {days.map((day) => (
                <label className={styles.dateOption} key={day.date}>
                  <input type="radio" name="placement-date" value={day.date} checked={selected === day.date}
                    disabled={day.date === originalDate} onChange={() => onSelectDate(day.date)} />
                  <span className={styles.dateOptionText}>
                    <span className={styles.dateOptionNumber}>DAY {day.number}</span>
                    <time dateTime={day.date}>{day.label} ({formatTripWeekday(day.date, "short")})</time>
                  </span>
                  {day.date === originalDate && <small className={styles.currentDate}>현재 날짜</small>}
                </label>
              ))}
            </fieldset>
          )}
        </div>
        <div className={styles.placementFooter}>
          {selectedDay && !days.some((day) => day.date === selected) && (
            <p className={styles.placementCaption}>선택한 날짜 · DAY {selectedDay}</p>
          )}
          {notice && (
            <div className={styles.notice}>
              <p role="alert">{notice.message}</p>
              {notice.signIn && <TripSignInLink />}
              {needsVerification && (
                <PaperButton variant="secondary" ref={verify} disabled={busy} onClick={onVerify}>
                  이동 결과 다시 확인
                </PaperButton>
              )}
            </div>
          )}
          <div className={`${paperDialog.actions} ${styles.placementActions}`}>
            <PaperButton variant="secondary" disabled={busy} onClick={onClose}>취소</PaperButton>
            <PaperButton type="submit" ref={confirm} disabled={confirmDisabled} loading={busy}>
              {confirmLabel}
            </PaperButton>
          </div>
        </div>
      </form>
      <span className="visually-hidden" role="status">{busy ? confirmLabel : null}</span>
    </dialog>
  );
}
