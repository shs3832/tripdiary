import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { PaperButton, PaperIconButton } from "@/components/paper-button";
import type { TripPeriod } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import { PaperTripHeader } from "./paper-trip-header";
import { TripSignInLink } from "./trip-sign-in-link";
import paperLayout from "./paper-trip-layout.module.css";
import styles from "./trip-form.module.css";
import paperPeriod from "./trip-period-picker.module.css";
import tripStyles from "./trip-page.module.css";

type PeriodFeedback = {
  message: string;
  signIn?: boolean;
  action?: { label: string; onClick: () => void };
};

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

function dateValue(year: number, month: number, day: number) {
  return [String(year).padStart(4, "0"), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

function displayDate(value: string, compact: boolean) {
  return value ? value.replaceAll("-", ".") : compact ? "—" : "날짜 선택";
}

export function TripPeriodPicker({
  appearance,
  period,
  currentPeriod,
  onCancel,
  onConfirm,
  headingLabel,
  backLabel = "새 여행 만들기",
  confirmLabel = "날짜 선택 완료",
  confirmButtonRef,
  busy = false,
  disabled = false,
  confirmationBlocked = false,
  allowClear = true,
  feedback,
  renderLogout,
}: {
  appearance?: "paper";
  period: TripPeriod | null;
  currentPeriod?: TripPeriod | null;
  onCancel: () => void;
  onConfirm: (period: TripPeriod | null) => void;
  headingLabel?: string;
  backLabel?: string;
  confirmLabel?: string;
  confirmButtonRef?: RefObject<HTMLButtonElement | null>;
  busy?: boolean;
  disabled?: boolean;
  confirmationBlocked?: boolean;
  allowClear?: boolean;
  feedback?: PeriodFeedback;
  renderLogout?: (hasDraft: boolean) => ReactNode;
}) {
  const [startDate, setStartDate] = useState(period?.startDate ?? "");
  const [endDate, setEndDate] = useState(period?.endDate ?? "");
  const [active, setActive] = useState<"start" | "end">("start");
  const [month, setMonth] = useState(() => {
    if (period) return new Date(`${period.startDate.slice(0, 7)}-01T12:00:00`);
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1, 12);
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const feedbackRegion = useRef<HTMLDivElement>(null);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = month.getDay();
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const canConfirm = Boolean(startDate && endDate);
  const isEditing = currentPeriod !== undefined;
  const hasChanges = startDate !== (currentPeriod?.startDate ?? "") || endDate !== (currentPeriod?.endDate ?? "");
  const datesDisabled = busy || disabled || confirmationBlocked;
  const duration = canConfirm ? Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1 : 0;
  const feedbackMessage = feedback?.message;
  const isPaper = appearance === "paper";
  const pickerStyles = isPaper ? paperPeriod : styles;
  const ConfirmButton = isPaper ? PaperButton : "button";

  useEffect(() => { heading.current?.focus(); }, []);

  useEffect(() => {
    if (!isEditing || !feedbackMessage || busy || disabled) return;
    const action = feedbackRegion.current?.querySelector<HTMLElement>("button:not(:disabled), a[href]");
    const confirm = confirmButtonRef?.current;
    const retry = confirm && !confirm.disabled ? confirm : null;
    (action ?? retry ?? feedbackRegion.current)?.focus();
  }, [isEditing, feedbackMessage, busy, disabled, confirmButtonRef]);

  function changeMonth(offset: number) {
    const nextMonth = new Date(month);
    nextMonth.setMonth(monthIndex + offset);
    setMonth(nextMonth);
  }

  function chooseField(field: "start" | "end") {
    const date = field === "start" ? startDate : endDate;
    if (date) setMonth(new Date(`${date.slice(0, 7)}-01T12:00:00`));
    setActive(field);
  }

  function selectDate(date: string) {
    if (active === "start") {
      setStartDate(date);
      if (endDate && date > endDate) setEndDate("");
      setActive("end");
    } else {
      setEndDate(date);
    }
  }

  const back = (
    <button type="button" className={isPaper ? paperLayout.back : tripStyles.back}
      disabled={busy || disabled} onClick={onCancel}>
      <span className={isPaper ? paperLayout.backIcon : tripStyles.backIcon} aria-hidden="true" /> {backLabel}
    </button>
  );
  const logout = renderLogout?.(isEditing ? hasChanges : Boolean(startDate));
  const title = (
    <>
      <h1 ref={heading} tabIndex={-1}>{headingLabel ?? (isEditing ? "여행 기간 변경" : "여행 기간 설정")}</h1>
      <p className={isPaper ? paperPeriod.instructions : styles.intro}>여행 시작일과 종료일을 선택해 주세요.</p>
    </>
  );
  const calendar = (
    <>
      <div className={pickerStyles.dateFields} aria-label="여행 기간" role="group">
        <button type="button" aria-pressed={active === "start"} disabled={datesDisabled} onClick={() => chooseField("start")}>
          <span>시작일</span><strong>{displayDate(startDate, isPaper)}</strong>
        </button>
        <button type="button" aria-pressed={active === "end"} disabled={datesDisabled || !startDate} onClick={() => chooseField("end")}>
          <span>종료일</span><strong>{displayDate(endDate, isPaper)}</strong>
        </button>
      </div>

      <div className={pickerStyles.monthHeader}>
        <PaperIconButton variant="plain" aria-label="이전 달" onClick={() => changeMonth(-1)}
          disabled={datesDisabled || (year === 1 && monthIndex === 0)}
          icon={<span className={pickerStyles.previousMonthIcon} aria-hidden="true" />} />
        <p aria-live="polite">{year}년 {monthIndex + 1}월</p>
        <PaperIconButton variant="plain" aria-label="다음 달" onClick={() => changeMonth(1)}
          disabled={datesDisabled || (year === 9999 && monthIndex === 11)}
          icon={<span className={pickerStyles.nextMonthIcon} aria-hidden="true" />} />
      </div>

      <div className={pickerStyles.calendar} role="group" aria-label={active === "start" ? "시작일 선택" : "종료일 선택"}>
        {weekdays.map((day) => <span className={pickerStyles.weekday} key={day} aria-hidden="true">{day}</span>)}
        {Array.from({ length: firstWeekday }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
        {Array.from({ length: lastDay }, (_, index) => {
          const day = index + 1;
          const date = dateValue(year, monthIndex + 1, day);
          const isBoundary = date === startDate || date === endDate;
          const weekday = (firstWeekday + index) % 7;
          const inRange = canConfirm && date >= startDate && date <= endDate;
          return (
            <button type="button" key={date} aria-label={`${year}년 ${monthIndex + 1}월 ${day}일`}
              aria-pressed={isBoundary} disabled={datesDisabled || (active === "end" && date < startDate)}
              className={date > startDate && date < endDate ? pickerStyles.inPeriod : undefined}
              data-range-before={inRange && date > startDate && day > 1 && weekday > 0 || undefined}
              data-range-after={inRange && date < endDate && day < lastDay && weekday < 6 || undefined}
              onClick={() => selectDate(date)}>{day}</button>
          );
        })}
      </div>

      <div className={pickerStyles.periodSummary} aria-live="polite">
        <p>선택한 여행 기간</p>
        <div>
          <span>{canConfirm ? formatTripPeriod(startDate, endDate) : "시작일과 종료일을 선택해 주세요."}</span>
          {canConfirm && <strong>{duration}일</strong>}
        </div>
      </div>
    </>
  );

  return (
    <main className={isPaper ? `${paperLayout.page} ${paperPeriod.periodPage}` : `${tripStyles.page} ${styles.page} ${styles.periodPage}`}>
      <div className={isPaper ? paperPeriod.periodContent : `${styles.content} ${styles.periodContent}`}>
        <div className={pickerStyles.periodBody}>
          {isPaper ? (
            <PaperTripHeader back={back} logout={logout} plainOnMobile>{title}</PaperTripHeader>
          ) : (
            <>
              <header className={`${tripStyles.header} ${tripStyles.actionHeader}`}>{back}{logout}</header>
              {title}
            </>
          )}
          {isPaper ? <div className={paperPeriod.calendarContent}>{calendar}</div> : calendar}
        </div>

        {feedback && (
          <div ref={feedbackRegion} className={isPaper ? `${styles.error} ${paperPeriod.feedback}` : styles.error} tabIndex={isEditing ? -1 : undefined}>
            <p role="alert">{feedback.message}</p>
            {feedback.signIn && <TripSignInLink />}
            {feedback.action && (
              <button type="button" className={pickerStyles.clearDates} disabled={busy || disabled} onClick={feedback.action.onClick}>
                {feedback.action.label}
              </button>
            )}
          </div>
        )}

        <div className={pickerStyles.periodActions}>
          {period && !isEditing && allowClear && <button type="button" className={pickerStyles.clearDates} disabled={datesDisabled} onClick={() => onConfirm(null)}>날짜 미정으로 두기</button>}
          <ConfirmButton ref={confirmButtonRef} type="button"
            {...(isPaper ? { loading: busy } : { className: styles.primary })}
            disabled={!canConfirm || datesDisabled || (isEditing && !hasChanges)}
            onClick={() => onConfirm({ startDate, endDate })}>
            {busy ? "기간 확인 중…" : confirmLabel}
          </ConfirmButton>
        </div>
      </div>
    </main>
  );
}
