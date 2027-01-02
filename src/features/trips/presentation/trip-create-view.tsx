import Link from "next/link";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { PaperButton, PaperButtonIcon } from "@/components/paper-button";
import { PaperTextField } from "@/components/paper-text-field";
import type { TripPeriod } from "@/types/trip";
import { TripDraftConfirmDialog } from "./trip-draft-confirm-dialog";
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
      plainOnMobile
      heading={<h1>새 여행 만들기</h1>}
    >
      {children}
    </PaperTripFormPage>
  );
}

export function TripCreateView({
  title, destination, period, submission, busy, logout, onTitle, onDestination, onPeriod, onSubmit, canLeave,
  leaveDialog, onDiscard,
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
  leaveDialog: RefObject<HTMLDialogElement | null>;
  onDiscard: () => void;
}) {
  const [isChoosingPeriod, setIsChoosingPeriod] = useState(false);
  const dateButton = useRef<HTMLButtonElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const restoreDateFocus = useRef(false);
  const isPending = submission.status === "pending";
  const error = submission.status === "error" ? submission : null;
  const periodError = error?.fields?.startDate || error?.fields?.endDate;
  const isRetry = error?.kind === "retry";

  useEffect(() => {
    if (error?.fields?.title) titleField.current?.focus();
  }, [error]);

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
      <form className={styles.createForm} noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(); }} aria-busy={isPending}>
        <fieldset className={styles.fields}
          disabled={busy || error?.kind === "retry" || error?.kind === "check" || error?.lockEdits}>
          <PaperTextField
            ref={titleField}
            id="trip-title"
            name="title"
            label="여행 이름"
            required
            value={title}
            placeholder="예: 제주에서 천천히"
            error={error?.fields?.title}
            onChange={onTitle}
          />
          <PaperTextField
            id="trip-destination"
            name="destination"
            label="여행지"
            value={destination}
            placeholder="예: 제주"
            error={error?.fields?.destination}
            onChange={onDestination}
          />
          <TripPeriodField ref={dateButton} period={period} label="여행 기간"
            error={periodError} onChoose={() => setIsChoosingPeriod(true)} />
        </fieldset>
        {error && !error.fields?.title && !error.fields?.destination && !periodError && <p className={styles.error} role="alert">{error.message}</p>}
        {error?.kind === "login" && <TripSignInLink className={styles.loginLink} />}
        <PaperButton type="submit"
          className={styles.createSubmit}
          disabled={busy || error?.kind === "check"} loading={isPending} icon={isRetry && <PaperButtonIcon name="retry" />}>
          {isPending ? "여행 만드는 중…" : isRetry ? "다시 시도" : "여행 만들기"}
        </PaperButton>
      </form>
      <TripDraftConfirmDialog ref={leaveDialog} cancelAutoFocus onConfirm={onDiscard} />
    </TripCreateShell>
  );
}
