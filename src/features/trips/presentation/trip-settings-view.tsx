import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import paperButton from "@/components/paper-button.module.css";
import paperDialog from "@/components/paper-dialog.module.css";
import paperField from "@/components/paper-text-field.module.css";
import { PaperTextField } from "@/components/paper-text-field";
import type { TripPeriod, TripSummary } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import { PaperTripHeader } from "./paper-trip-header";
import layout from "./trip-create.module.css";
import form from "./trip-form.module.css";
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
    <main className={layout.page}>
      <PaperTripHeader
        back={
          <button type="button" className={layout.back} disabled={busy} onClick={onBack}>
            <span className={layout.backIcon} aria-hidden="true" />
            <span className={styles.backTitle}>{savedTitle}</span>
          </button>
        }
        logout={logout}
      >
        <h1 ref={heading} tabIndex={-1}>여행 설정</h1>
        <p className={styles.savedTitle}>{savedTitle}</p>
      </PaperTripHeader>
      <div className={layout.content}>
        <form className={styles.settings} aria-busy={busy}
          onSubmit={(event) => { event.preventDefault(); if (canSave) onSave(); }}>
          <fieldset className={`${form.fields} ${styles.fields}`} disabled={disabled}>
            <PaperTextField id="trip-title" name="title" label="여행 이름"
              required value={title} onChange={onTitle} />
            <PaperTextField id="trip-destination" name="destination" label="여행지 (선택)"
              value={destination} leadingIcon={<span className={form.destinationIcon} />} onChange={onDestination} />
            <div className={paperField.field}>
              <p className={paperField.label} id="settings-period">여행 기간</p>
              <button type="button" className={`${paperField.surface} ${form.paperDateButton}`} data-empty={!period}
                aria-labelledby="settings-period settings-dates" onClick={onChoose}>
                <span className={form.paperCalendarIcon} aria-hidden="true" />
                <span className={form.paperDateValue} id="settings-dates">
                  {period ? formatTripPeriod(period.startDate, period.endDate) : "날짜 미정"}
                </span>
                <span className={form.paperDateCaret} aria-hidden="true" />
              </button>
              {period && <button className={styles.clear} type="button" onClick={onClear}>날짜 미정으로 변경</button>}
            </div>
          </fieldset>
          {message && (
            <div className={styles.notice}>
              <p role="alert">{message}</p>
              {signIn && <a href="/login" target="_blank" rel="noopener">새 탭에서 로그인</a>}
              {onVerify && <button className={styles.clear} type="button" disabled={busy} onClick={onVerify}>저장 상태 다시 확인</button>}
              {latest && (
                <>
                  <p>{latest.title} · {latest.destination || "여행지 미정"} · {formatTripPeriod(latest.startDate, latest.endDate)}</p>
                  <button className={styles.clear} type="button" onClick={onReview}>최신 내용 확인했어요</button>
                </>
              )}
            </div>
          )}
          <button type="submit" className={`${paperButton.primary} ${styles.save}`}
            disabled={!canSave} data-loading={busy || undefined}>
            {busy && <span className={`${paperButton.icon} ${paperButton.loadingIcon}`} aria-hidden="true" />}
            {busy ? "처리 중…" : "변경사항 저장"}
          </button>
          <div className={styles.deletionEntry}>
            <button type="button" disabled={deleteDisabled} onClick={(event) => {
              event.currentTarget.focus();
              onDelete();
            }}>여행 삭제</button>
          </div>
        </form>
        <dialog className={paperDialog.dialog} ref={leaveDialog} aria-labelledby="settings-leave">
          <h2 id="settings-leave">변경사항을 저장하지 않고 나갈까요?</h2>
          <form method="dialog" className={`${paperDialog.actions} ${paperDialog.stackedActions}`}>
            <button type="submit" className={paperButton.primary}>계속 편집</button>
            <button type="button" className={paperButton.secondary} onClick={onDiscard}>저장하지 않고 나가기</button>
          </form>
        </dialog>
      </div>
    </main>
  );
}
