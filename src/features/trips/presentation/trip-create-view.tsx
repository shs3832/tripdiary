import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { TripPeriod } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import type { TripCreationState } from "../workspace-types";
import { TripPeriodPicker } from "./trip-period-picker";
import styles from "./trip-form.module.css";
import tripStyles from "./trip-page.module.css";

export function TripCreateShell({ children, logout, busy, canLeave }: {
  children: ReactNode;
  logout?: ReactNode;
  busy?: boolean;
  canLeave?: () => boolean;
}) {
  return (
    <main className={`${tripStyles.page} ${styles.page}`}>
      <div className={styles.content}>
        <header className={`${tripStyles.header} ${tripStyles.actionHeader}`}>
          <Link
            href="/trips"
            className={tripStyles.back}
            aria-disabled={busy}
            onNavigate={(event) => { if (canLeave && !canLeave()) event.preventDefault(); }}
          >
            <span className={tripStyles.backIcon} aria-hidden="true" /> 내 여행
          </Link>
          {logout}
        </header>
        <h1>새 여행 만들기</h1>
        <p className={styles.intro}>여행 이름만 있어도 시작할 수 있어요.</p>

        {children}
      </div>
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
      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); onSubmit(); }} aria-busy={isPending}>
        <fieldset className={styles.fields}
          disabled={busy || error?.kind === "retry" || error?.kind === "check" || error?.lockEdits}>
          <div className={styles.field}>
            <label htmlFor="trip-title">여행 이름 <span aria-hidden="true">*</span></label>
            <input id="trip-title" name="title" required value={title} placeholder="예: 제주 여행"
              aria-invalid={Boolean(error?.fields?.title)}
              aria-describedby={error?.fields?.title ? "title-error" : undefined}
              onChange={(event) => onTitle(event.target.value)} />
            {error?.fields?.title && <p id="title-error" className={styles.error}>{error.fields.title}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor="trip-destination">여행지 (선택)</label>
            <input id="trip-destination" name="destination" value={destination} placeholder="예: 제주도"
              aria-invalid={Boolean(error?.fields?.destination)}
              aria-describedby={error?.fields?.destination ? "destination-error" : undefined}
              onChange={(event) => onDestination(event.target.value)} />
            {error?.fields?.destination && <p id="destination-error" className={styles.error}>{error.fields.destination}</p>}
          </div>
          <div className={styles.field}>
            <p id="trip-period-label" className={styles.label}>여행 날짜 (선택)</p>
            <button type="button" className={styles.dateButton} ref={dateButton}
              aria-labelledby="trip-period-label trip-period-value"
              aria-describedby={periodError ? "period-hint period-error" : "period-hint"}
              onClick={() => setIsChoosingPeriod(true)}>
              <span className={styles.calendarIcon} aria-hidden="true" />
              <span id="trip-period-value" className={period ? styles.selectedPeriod : undefined}>
                {period ? formatTripPeriod(period.startDate, period.endDate) : "날짜 선택 또는 나중에 정하기"}
              </span>
              <span className={styles.chevronIcon} aria-hidden="true" />
            </button>
            <p id="period-hint" className={styles.hint}>날짜를 정하기 전에도 여행 노트를 작성할 수 있어요.</p>
            {periodError && <p id="period-error" className={styles.error}>{periodError}</p>}
          </div>
        </fieldset>
        {error && <p className={styles.error} role="alert">{error.message}</p>}
        {error?.kind === "login" && <a className={styles.loginLink} href="/login" target="_blank" rel="noopener">로그인 화면 열기</a>}
        <button type="submit" className={styles.primary} disabled={!title.trim() || busy || error?.kind === "check"}>
          {isPending ? "만드는 중…" : error?.kind === "retry" ? "다시 시도" : "여행 만들기"}
        </button>
      </form>
    </TripCreateShell>
  );
}
