import { type ReactNode, type Ref, useId } from "react";
import field from "@/components/paper-text-field.module.css";
import type { TripPeriod } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import styles from "./trip-form.module.css";

export function TripPeriodField({ ref, period, label, error, onChoose, children }: {
  ref?: Ref<HTMLButtonElement>;
  period: TripPeriod | null;
  label: string;
  error?: string;
  onChoose: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const errorId = `${id}-error`;

  return (
    <div className={field.field}>
      <p id={labelId} className={field.label}>{label}</p>
      <button type="button" ref={ref} className={`${field.surface} ${styles.paperDateButton}`}
        data-empty={!period} aria-invalid={error ? true : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={error ? errorId : undefined}
        onClick={onChoose}>
        <span id={valueId} className={styles.paperDateValue}>
          <span className={styles.paperDesktopDate}>
            <span className={styles.paperDesktopCalendar} aria-hidden="true" />
            {period ? formatTripPeriod(period.startDate, period.endDate) : "기간 선택"}
          </span>
          <span className={styles.paperDateFields}>
            <span><span className={styles.paperCalendarIcon} aria-hidden="true" />
              {period ? <time dateTime={period.startDate}>{period.startDate.replaceAll("-", ".")}</time> : "시작일"}
            </span>
            <span><span className={styles.paperCalendarIcon} aria-hidden="true" />
              {period ? <time dateTime={period.endDate}>{period.endDate.replaceAll("-", ".")}</time> : "종료일"}
            </span>
          </span>
        </span>
        <span className={styles.paperDateCaret} aria-hidden="true" />
      </button>
      {error && <p id={errorId} className={field.error}>{error}</p>}
      {children}
    </div>
  );
}
