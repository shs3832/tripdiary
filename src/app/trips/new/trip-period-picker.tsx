import { useEffect, useRef, useState } from "react";
import tripStyles from "@/features/trips/presentation/trip-page.module.css";
import { formatTripPeriod } from "@/features/trips/trip-summary";
import styles from "@/features/trips/presentation/trip-form.module.css";

export type TripPeriod = { startDate: string; endDate: string };

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

function dateValue(year: number, month: number, day: number) {
  return [String(year).padStart(4, "0"), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

function displayDate(value: string) {
  return value ? value.replaceAll("-", ".") : "날짜 선택";
}

export function TripPeriodPicker({
  period,
  onCancel,
  onConfirm,
}: {
  period: TripPeriod | null;
  onCancel: () => void;
  onConfirm: (period: TripPeriod | null) => void;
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
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = month.getDay();
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const canConfirm = Boolean(startDate && endDate);
  const duration = canConfirm ? Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1 : 0;

  useEffect(() => { heading.current?.focus(); }, []);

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

  return (
    <main className={`${tripStyles.page} ${styles.page}`}>
      <div className={`${styles.content} ${styles.periodContent}`}>
        <header className={`${tripStyles.header} ${styles.header}`}>
          <button type="button" className={styles.back} onClick={onCancel}>
            <span className={styles.periodBackIcon} aria-hidden="true" /> 새 여행 만들기
          </button>
        </header>
        <h1 ref={heading} tabIndex={-1}>여행 기간 설정</h1>
        <p className={styles.intro}>여행 시작일과 종료일을 선택해 주세요.</p>

        <div className={styles.dateFields} aria-label="여행 기간" role="group">
          <button type="button" aria-pressed={active === "start"} onClick={() => chooseField("start")}>
            <span>시작일</span><strong>{displayDate(startDate)}</strong>
          </button>
          <button type="button" aria-pressed={active === "end"} disabled={!startDate} onClick={() => chooseField("end")}>
            <span>종료일</span><strong>{displayDate(endDate)}</strong>
          </button>
        </div>

        <div className={styles.monthHeader}>
          <button type="button" aria-label="이전 달" onClick={() => changeMonth(-1)} disabled={year === 1 && monthIndex === 0}>
            <span className={styles.previousMonthIcon} aria-hidden="true" />
          </button>
          <p aria-live="polite">{year}년 {monthIndex + 1}월</p>
          <button type="button" aria-label="다음 달" onClick={() => changeMonth(1)} disabled={year === 9999 && monthIndex === 11}>
            <span className={styles.nextMonthIcon} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.calendar} role="group" aria-label={active === "start" ? "시작일 선택" : "종료일 선택"}>
          {weekdays.map((day) => <span className={styles.weekday} key={day} aria-hidden="true">{day}</span>)}
          {Array.from({ length: firstWeekday }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
          {Array.from({ length: lastDay }, (_, index) => {
            const day = index + 1;
            const date = dateValue(year, monthIndex + 1, day);
            const isBoundary = date === startDate || date === endDate;
            return (
              <button type="button" key={date} aria-label={`${year}년 ${monthIndex + 1}월 ${day}일`}
                aria-pressed={isBoundary} disabled={active === "end" && date < startDate}
                className={date > startDate && date < endDate ? styles.inPeriod : undefined}
                onClick={() => selectDate(date)}>{day}</button>
            );
          })}
        </div>

        <div className={styles.periodSummary} aria-live="polite">
          <p>선택한 여행 기간</p>
          <div>
            <span>{canConfirm ? formatTripPeriod(startDate, endDate) : "시작일과 종료일을 선택해 주세요."}</span>
            {canConfirm && <strong>{duration}일</strong>}
          </div>
        </div>

        <div className={styles.periodActions}>
          {period && <button type="button" className={styles.clearDates} onClick={() => onConfirm(null)}>날짜 미정으로 두기</button>}
          <button type="button" className={styles.primary} disabled={!canConfirm} onClick={() => onConfirm({ startDate, endDate })}>
            날짜 선택 완료
          </button>
        </div>
      </div>
    </main>
  );
}
