import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import type { TripPeriod, TripSummary } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import form from "./trip-form.module.css";
import page from "./trip-page.module.css";
import styles from "./trip-settings.module.css";

type SettingsProps = {
  savedTitle: string;
  title: string;
  destination: string;
  period: TripPeriod | null;
  disabled: boolean;
  busy: boolean;
  canSave: boolean;
  logout: ReactNode;
  leaveDialog: RefObject<HTMLDialogElement | null>;
  message?: string;
  signIn?: boolean;
  latest?: TripSummary;
  onTitle: (value: string) => void;
  onDestination: (value: string) => void;
  onChoose: () => void;
  onClear: () => void;
  onSave: () => void;
  onBack: () => void;
  onDiscard: () => void;
  onReview: () => void;
  onVerify?: () => void;
  deleteDisabled: boolean;
  onDelete: () => void;
};

export function TripSettingsView({
  savedTitle, title, destination, period, disabled, busy, canSave, logout, leaveDialog, message, signIn, latest,
  onTitle, onDestination, onChoose, onClear, onSave, onBack, onDiscard, onReview, onVerify, deleteDisabled, onDelete,
}: SettingsProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  return (
    <main className={`${page.page} ${form.page}`}>
      <div className={`${form.content} ${styles.content}`}>
        <header className={page.header}>
          <button type="button" className={page.back} disabled={busy} onClick={onBack}>
            <span className={page.backIcon} aria-hidden="true" />
            <span className={styles.backTitle}>{savedTitle}</span>
          </button>
          {logout}
        </header>
        <h1 ref={heading} tabIndex={-1}>여행 설정</h1>
        <form className={`${form.form} ${styles.settings}`} aria-busy={busy}
          onSubmit={(event) => { event.preventDefault(); if (canSave) onSave(); }}>
          <fieldset className={form.fields} disabled={disabled}>
            <div className={form.field}>
              <label htmlFor="trip-title">여행 이름 <span aria-hidden="true">*</span></label>
              <input id="trip-title" required value={title} onChange={(event) => onTitle(event.target.value)} />
            </div>
            <div className={form.field}>
              <label htmlFor="trip-destination">여행지 (선택)</label>
              <input id="trip-destination" value={destination} onChange={(event) => onDestination(event.target.value)} />
            </div>
            <div className={form.field}>
              <p className={form.label} id="settings-period">여행 기간</p>
              <button type="button" className={form.dateButton} aria-labelledby="settings-period settings-dates" onClick={onChoose}>
                <span className={form.calendarIcon} aria-hidden="true" />
                <span className={form.selectedPeriod} id="settings-dates">
                  {period ? formatTripPeriod(period.startDate, period.endDate) : "날짜 미정"}
                </span>
                <span className={form.chevronIcon} aria-hidden="true" />
              </button>
              {period && <button className={styles.clear} type="button" onClick={onClear}>날짜 미정으로 변경</button>}
            </div>
          </fieldset>
          {message && (
            <div className={styles.notice}>
              <p role="alert">{message}</p>
              {signIn && <a className={form.loginLink} href="/login" target="_blank" rel="noopener">새 탭에서 로그인</a>}
              {onVerify && <button className={styles.clear} type="button" disabled={busy} onClick={onVerify}>저장 상태 다시 확인</button>}
              {latest && (
                <>
                  <p>{latest.title} · {latest.destination || "여행지 미정"} · {formatTripPeriod(latest.startDate, latest.endDate)}</p>
                  <button className={styles.clear} type="button" onClick={onReview}>최신 내용 확인했어요</button>
                </>
              )}
            </div>
          )}
          <div className={styles.actions}>
            <button type="submit" className={form.primary} disabled={!canSave}>{busy ? "처리 중…" : "변경사항 저장"}</button>
          </div>
          <div className={styles.deletionEntry}>
            <button type="button" disabled={deleteDisabled} onClick={(event) => {
              event.currentTarget.focus();
              onDelete();
            }}>여행 삭제</button>
          </div>
        </form>
        <dialog className={form.periodDialog} ref={leaveDialog} aria-labelledby="settings-leave">
          <h2 id="settings-leave">변경사항을 저장하지 않고 나갈까요?</h2>
          <form method="dialog" className={form.periodDialogActions}>
            <button type="submit">계속 편집</button>
            <button type="button" onClick={onDiscard}>저장하지 않고 나가기</button>
          </form>
        </dialog>
      </div>
    </main>
  );
}
