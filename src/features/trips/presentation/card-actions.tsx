import { useRef } from "react";
import styles from "./trip-schedule.module.css";

export function CardActions({ title, actions }: {
  title: string;
  actions: { label: string; disabled?: boolean; onSelect: (trigger: HTMLElement) => void }[];
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  return (
    <details
      className={styles.cardActions}
      ref={details}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
          summary.current?.focus();
        }
      }}
    >
      <summary aria-label={`${title} 카드 메뉴`} ref={summary}>
        <span aria-hidden="true"><i /><i /><i /></span>
      </summary>
      <div className={styles.cardActionMenu}>
        {actions.map(({ label, disabled, onSelect }) => (
          <button key={label} type="button" disabled={disabled} onClick={() => {
            if (details.current) details.current.open = false;
            if (summary.current) {
              summary.current.focus();
              onSelect(summary.current);
            }
          }}>{label}</button>
        ))}
      </div>
    </details>
  );
}
