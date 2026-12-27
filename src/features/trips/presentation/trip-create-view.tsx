import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import paperButton from "@/components/paper-button.module.css";
import paperField from "@/components/paper-text-field.module.css";
import { PaperTextField } from "@/components/paper-text-field";
import type { TripPeriod } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import type { TripCreationState } from "../workspace-types";
import { PaperTripHeader } from "./paper-trip-header";
import { TripPeriodPicker } from "./trip-period-picker";
import styles from "./trip-form.module.css";
import layout from "./trip-create.module.css";

export function TripCreateShell({ children, logout, busy, canLeave }: {
  children: ReactNode;
  logout?: ReactNode;
  busy?: boolean;
  canLeave?: () => boolean;
}) {
  return (
    <main className={layout.page}>
      <PaperTripHeader
        back={
          <Link
            href="/trips"
            className={layout.back}
            aria-disabled={busy}
            onNavigate={(event) => { if (canLeave && !canLeave()) event.preventDefault(); }}
          >
            <span className={layout.backIcon} aria-hidden="true" />
            내 여행
          </Link>
        }
        logout={logout}
      >
        <h1>새 여행 만들기</h1>
        <p>여행 이름만 있어도 시작할 수 있어요.</p>
      </PaperTripHeader>
      <div className={layout.content}>{children}</div>
    </main>
  );
}

export function TripCreateView({
  title, destination, period, submission, busy, logout, onTitle, onDestination, onPeriod, onSubmit, canLeave,
}: {
  title: string;
  destination: string;
  period: TripPeriod | null;
  submission: TripCreationState;
  busy: boolean;
  logout: ReactNode;
  onTitle: (value: string) => void;
  onDestination: (value: string) => void;
  onPeriod: (period: TripPeriod | null) => void;
  onSubmit: () => void;
  canLeave: () => boolean;
}) {
  const [isChoosingPeriod, setIsChoosingPeriod] = useState(false);
  const dateButton = useRef<HTMLButtonElement>(null);
  const restoreDateFocus = useRef(false);
  const isPending = submission.status === "pending";
  const error = submission.status === "error" ? submission : null;
  const periodError = error?.fields?.startDate || error?.fields?.endDate;
  const isRetry = error?.kind === "retry";
  const submitIcon = isPending ? paperButton.loadingIcon : isRetry ? paperButton.retryIcon : null;

  useEffect(() => {
    if (!isChoosingPeriod && restoreDateFocus.current) {
      dateButton.current?.focus();
      restoreDateFocus.current = false;
    }
  }, [isChoosingPeriod]);

  function closePeriodPicker() {
    restoreDateFocus.current = true;
    setIsChoosingPeriod(false);
  }

  if (isChoosingPeriod) {
    return (
      <TripPeriodPicker
        appearance="paper"
        period={period}
        onCancel={closePeriodPicker}
        onConfirm={(nextPeriod) => {
          onPeriod(nextPeriod);
          closePeriodPicker();
        }}
      />
    );
  }

  return (
    <TripCreateShell busy={busy} logout={logout} canLeave={canLeave}>
      <form className={`${styles.form} ${layout.form}`} onSubmit={(event) => { event.preventDefault(); onSubmit(); }} aria-busy={isPending}>
        <fieldset className={styles.fields}
          disabled={busy || error?.kind === "retry" || error?.kind === "check" || error?.lockEdits}>
          <PaperTextField
            id="trip-title"
            name="title"
            label="여행 이름"
            required
            value={title}
            placeholder="예: 제주 여행"
            error={error?.fields?.title}
            onChange={onTitle}
          />
          <PaperTextField
            id="trip-destination"
            name="destination"
            label="여행지 (선택)"
            value={destination}
            placeholder="예: 제주도"
            error={error?.fields?.destination}
            leadingIcon={<span className={styles.destinationIcon} />}
            onChange={onDestination}
          />
          <div className={paperField.field}>
            <p id="trip-period-label" className={paperField.label}>여행 날짜 (선택)</p>
            <button
              type="button"
              className={`${paperField.surface} ${styles.paperDateButton}`}
              ref={dateButton}
              data-empty={!period}
              aria-invalid={Boolean(periodError)}
              aria-labelledby="trip-period-label trip-period-value"
              aria-describedby={periodError ? "period-hint period-error" : "period-hint"}
              onClick={() => setIsChoosingPeriod(true)}
            >
              <span className={styles.paperCalendarIcon} aria-hidden="true" />
              <span id="trip-period-value" className={styles.paperDateValue}>
                {period ? formatTripPeriod(period.startDate, period.endDate) : "날짜 선택 또는 나중에 정하기"}
              </span>
              <span className={styles.paperDateCaret} aria-hidden="true" />
            </button>
            <p id="period-hint" className={paperField.hint}>날짜를 정하기 전에도 여행 노트를 작성할 수 있어요.</p>
            {periodError && <p id="period-error" className={paperField.error}>{periodError}</p>}
          </div>
        </fieldset>
        {error && <p className={styles.error} role="alert">{error.message}</p>}
        {error?.kind === "login" && <a className={styles.loginLink} href="/login" target="_blank" rel="noopener">로그인 화면 열기</a>}
        <button
          type="submit"
          className={`${paperButton.primary} ${styles.createSubmit}`}
          disabled={!title.trim() || busy || error?.kind === "check"}
          data-loading={isPending || undefined}
        >
          {submitIcon && <span className={`${paperButton.icon} ${submitIcon}`} aria-hidden="true" />}
          {isPending ? "만드는 중…" : isRetry ? "다시 시도" : "여행 만들기"}
        </button>
      </form>
    </TripCreateShell>
  );
}
