import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { PaperButton, PaperButtonIcon } from "@/components/paper-button";
import { PaperTextField } from "@/components/paper-text-field";
import type { TripPeriod } from "@/types/trip";
import { TripPeriodField } from "./trip-period-field";
import { TripSignInLink } from "./trip-sign-in-link";
import type { TripCreationState } from "../workspace-types";
import { PaperTripFormPage } from "./paper-trip-header";
import { TripPeriodPicker } from "./trip-period-picker";
import styles from "./trip-form.module.css";
import layout from "./paper-trip-layout.module.css";

export function TripCreateShell({ children, logout, busy, canLeave }: {
  children: ReactNode;
  logout?: ReactNode;
  busy?: boolean;
  canLeave?: () => boolean;
}) {
  return (
    <PaperTripFormPage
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
      heading={<><h1>새 여행 만들기</h1><p>여행 이름만 있어도 시작할 수 있어요.</p></>}
    >
      {children}
    </PaperTripFormPage>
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
      <form className={styles.createForm} onSubmit={(event) => { event.preventDefault(); onSubmit(); }} aria-busy={isPending}>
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
          <TripPeriodField ref={dateButton} period={period} label="여행 날짜 (선택)"
            emptyLabel="날짜 선택 또는 나중에 정하기" hint="날짜를 정하기 전에도 여행 노트를 작성할 수 있어요."
            error={periodError} onChoose={() => setIsChoosingPeriod(true)} />
        </fieldset>
        {error && <p className={styles.error} role="alert">{error.message}</p>}
        {error?.kind === "login" && <TripSignInLink className={styles.loginLink} label="로그인 화면 열기" />}
        <PaperButton type="submit"
          className={styles.createSubmit}
          disabled={!title.trim() || busy || error?.kind === "check"} loading={isPending} icon={isRetry && <PaperButtonIcon name="retry" />}>
          {isPending ? "만드는 중…" : isRetry ? "다시 시도" : "여행 만들기"}
        </PaperButton>
      </form>
    </TripCreateShell>
  );
}
