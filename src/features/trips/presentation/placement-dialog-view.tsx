import Link from "next/link";
import { type RefObject, useEffect, useRef } from "react";
import type { tripDayPage } from "../trip-days";
import { DaysPagination } from "./trip-schedule";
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
      <div className={styles.grip} aria-hidden="true" />
      <header className={styles.sheetHeader}>
        <h2 id="placement-title">{moving ? "날짜 변경" : "일정에 배치"}</h2>
        <button type="button" aria-label="닫기" className={styles.close} ref={close} disabled={busy} onClick={onClose} />
      </header>
      <p className={styles.caption}>선택한 카드</p>
      <p className={styles.selectedCard}>{cardTitle}</p>
      <form className={styles.placementForm} onSubmit={(event) => { event.preventDefault(); void onConfirm(); }}>
        {dayCount > 0 && (
          <fieldset className={styles.dateOptions} disabled={busy || notice?.blocked || needsVerification}>
            <legend>{moving ? "옮길 날짜를 선택하세요." : "배치할 날짜를 선택하세요."}</legend>
            <DaysPagination count={dayCount} page={page} onChange={onPageChange} />
            {days.map((day) => (
              <label className={styles.dateOption} key={day.date}>
                <input type="radio" name="placement-date" value={day.date} checked={selected === day.date}
                  disabled={day.date === originalDate} onChange={() => onSelectDate(day.date)} />
                <span><small>DAY {day.number}</small><strong>{day.label}</strong></span>
                {day.date === originalDate && <small>현재 날짜</small>}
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
            {needsVerification && (
              <button type="button" className={styles.secondary} ref={verify} disabled={busy} onClick={onVerify}>배치 상태 다시 확인</button>
            )}
          </div>
        )}
        <button type="submit" className={styles.confirm} ref={confirm} disabled={confirmDisabled}>
          {confirmLabel}
        </button>
        <button type="button" className={styles.cancel} disabled={busy} onClick={onClose}>취소</button>
      </form>
    </dialog>
  );
}
