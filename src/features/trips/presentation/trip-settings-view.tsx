import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { PaperButton } from "@/components/paper-button";
import { PaperConfirmDialog } from "@/components/paper-confirm-dialog";
import { PaperTextField } from "@/components/paper-text-field";
import type { TripPeriod, TripSummary } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import { TripPeriodField } from "./trip-period-field";
import { TripSignInLink } from "./trip-sign-in-link";
import { PaperTripFormPage } from "./paper-trip-header";
import layout from "./paper-trip-layout.module.css";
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
    <PaperTripFormPage
      back={
        <button type="button" className={layout.back} disabled={busy} onClick={onBack}>
          <span className={layout.backIcon} aria-hidden="true" />
          <span className={styles.backTitle}>{savedTitle}</span>
        </button>
      }
      logout={logout}
      heading={<><h1 ref={heading} tabIndex={-1}>여행 설정</h1><p className={styles.savedTitle}>{savedTitle}</p></>}
    >
      <form className={styles.settings} aria-busy={busy}
        onSubmit={(event) => { event.preventDefault(); if (canSave) onSave(); }}>
        <fieldset className={`${form.fields} ${styles.fields}`} disabled={disabled}>
          <PaperTextField id="trip-title" name="title" label="여행 이름"
            required value={title} onChange={onTitle} />
          <PaperTextField id="trip-destination" name="destination" label="여행지 (선택)"
            value={destination} leadingIcon={<span className={form.destinationIcon} />} onChange={onDestination} />
          <TripPeriodField period={period} label="여행 기간 (선택)" emptyLabel="기간 선택" onChoose={onChoose}>
            {period && <button className={styles.clear} type="button" onClick={onClear}>날짜 미정으로 변경</button>}
          </TripPeriodField>
        </fieldset>
        {message && (
          <div className={styles.notice}>
            <p role="alert">{message}</p>
            {signIn && <TripSignInLink />}
            {onVerify && <button className={styles.clear} type="button" disabled={busy} onClick={onVerify}>저장 상태 다시 확인</button>}
            {latest && (
              <>
                <p>{latest.title} · {latest.destination || "여행지 미정"} · {formatTripPeriod(latest.startDate, latest.endDate)}</p>
                <button className={styles.clear} type="button" onClick={onReview}>최신 내용 확인</button>
              </>
            )}
          </div>
        )}
        <PaperButton type="submit" className={styles.save}
          disabled={!canSave} loading={busy}>
          {busy ? "저장 중" : "변경사항 저장"}
        </PaperButton>
        <div className={styles.deletionEntry}>
          <button type="button" disabled={deleteDisabled} onClick={(event) => {
            event.currentTarget.focus();
            onDelete();
          }}>여행 삭제</button>
        </div>
      </form>
      <PaperConfirmDialog ref={leaveDialog} title="저장하지 않고 나가시겠습니까?"
        description="저장하지 않은 내용은 사라집니다."
        cancelLabel="계속 편집" confirmLabel="저장하지 않고 나가기" onConfirm={onDiscard} />
    </PaperTripFormPage>
  );
}
