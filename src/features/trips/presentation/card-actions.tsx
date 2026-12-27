import { useRef } from "react";
import { PaperButtonIcon } from "@/components/paper-button";
import styles from "./trip-schedule.module.css";

export function CardActions({ title, actions, onDelete }: {
  title: string;
  onDelete?: (trigger: HTMLElement) => void;
  actions: { label: string; iconClassName: string; disabled?: boolean; onSelect: (trigger: HTMLElement) => void }[];
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  function select(action: (trigger: HTMLElement) => void) {
    if (details.current) details.current.open = false;
    if (summary.current) {
      summary.current.focus();
      action(summary.current);
    }
  }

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
        <span className={styles.cardActionIcon} aria-hidden="true" />
      </summary>
      {/* WebKit blurs the summary before a button click, which would close the menu first. */}
      <div className={styles.cardActionMenu} onMouseDown={(event) => {
        if (event.button === 0 && event.target instanceof Element && event.target.closest("button")) event.preventDefault();
      }}>
        {actions.map(({ label, iconClassName, disabled, onSelect }) => (
          <button key={label} type="button" disabled={disabled} onClick={() => select(onSelect)}>
            <PaperButtonIcon className={iconClassName} />
            {label}
          </button>
        ))}
        {onDelete && (
          <button className={styles.deleteAction} type="button" onClick={() => select(onDelete)}>
            <PaperButtonIcon className={styles.deleteIcon} />
            삭제
          </button>
        )}
      </div>
    </details>
  );
}
