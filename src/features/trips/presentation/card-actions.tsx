import { useEffect, useRef, useState } from "react";
import { PaperButtonIcon } from "@/components/paper-button";
import styles from "./trip-schedule.module.css";

export function CardActions({ title, actions, onDelete }: {
  title: string;
  onDelete?: (trigger: HTMLElement) => void;
  actions: { label: string; iconClassName: string; disabled?: boolean; onSelect: (trigger: HTMLElement) => void }[];
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const trigger = summary.current;
    const panel = menu.current;
    const disclosure = details.current;
    if (!open || !trigger || !panel || !disclosure) return;

    const toolbar = trigger.closest("main")?.querySelector("header");
    const update = () => {
      const bounds = trigger.getBoundingClientRect();
      const toolbarBottom = toolbar?.getBoundingClientRect().bottom ?? 0;
      if (bounds.bottom <= toolbarBottom || bounds.top >= window.innerHeight) {
        disclosure.open = false;
        return;
      }
      const above = bounds.top - toolbarBottom - 12;
      const below = window.innerHeight - bounds.bottom - 12;
      const flip = below < panel.scrollHeight && above > below;
      panel.style.insetBlockStart = flip ? "auto" : "calc(100% + 4px)";
      panel.style.insetBlockEnd = flip ? "calc(100% + 4px)" : "auto";
      panel.style.maxHeight = Math.max(0, flip ? above : below) + "px";
    };
    update();
    window.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open]);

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
      onToggle={(event) => setOpen(event.currentTarget.open)}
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
      <summary aria-label={`${title} 노트 메뉴`} ref={summary}>
        <span className={styles.cardActionIcon} aria-hidden="true" />
      </summary>
      {/* WebKit blurs the summary before a button click, which would close the menu first. */}
      <div ref={menu} className={styles.cardActionMenu} onMouseDown={(event) => {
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
