import { type ReactNode, type Ref, useId } from "react";
import field from "@/components/paper-text-field.module.css";
import type { TripPeriod } from "@/types/trip";
import { formatTripPeriod } from "../trip-summary";
import styles from "./trip-form.module.css";

export function TripPeriodField({ ref, period, label, emptyLabel, hint, error, onChoose, children }: {
  ref?: Ref<HTMLButtonElement>;
  period: TripPeriod | null;
  label: string;
  emptyLabel: string;
  hint?: string;
  error?: string;
  onChoose: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className={field.field}>
      <p id={labelId} className={field.label}>{label}</p>
      <button type="button" ref={ref} className={`${field.surface} ${styles.paperDateButton}`}
        data-empty={!period} aria-invalid={error ? true : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={[hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined}
        onClick={onChoose}>
        <span className={styles.paperCalendarIcon} aria-hidden="true" />
        <span id={valueId} className={styles.paperDateValue}>
          {period ? formatTripPeriod(period.startDate, period.endDate) : emptyLabel}
        </span>
        <span className={styles.paperDateCaret} aria-hidden="true" />
      </button>
      {hint && <p id={hintId} className={field.hint}>{hint}</p>}
      {error && <p id={errorId} className={field.error}>{error}</p>}
      {children}
    </div>
  );
}
