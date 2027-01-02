import { useEffect, useId, useRef, useState } from "react";
import { PaperButton, PaperButtonIcon } from "@/components/paper-button";
import styles from "./trip-workspace.module.css";

export function TripSettingsMenu({ hasPeriod, disabled, onSettings, onOpenPeriod }: {
  hasPeriod: boolean;
  disabled: boolean;
  onSettings: (trigger: HTMLButtonElement) => void;
  onOpenPeriod: (trigger: HTMLButtonElement) => void;
}) {
  const menuId = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: Event) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  function select(action: (source: HTMLButtonElement) => void) {
    if (!trigger.current) return;
    setOpen(false);
    trigger.current.focus();
    action(trigger.current);
  }

  return (
    <div className={styles.tripMenu} ref={container} onKeyDown={(event) => {
      if (event.key !== "Escape" || !open) return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }}>
      <PaperButton ref={trigger} variant="secondary" className={styles.tripMenuTrigger} disabled={disabled}
        aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen(!open)}>
        설정
        <PaperButtonIcon className={styles.tripMenuIcon} />
      </PaperButton>
      {open && (
        <div id={menuId} className={styles.tripMenuItems}>
          <PaperButton variant="secondary" disabled={disabled} onClick={() => select(onSettings)}>여행 설정</PaperButton>
          <PaperButton variant="secondary" disabled={disabled} onClick={() => select(onOpenPeriod)}>
            {hasPeriod ? "기간 변경" : "기간 설정"}
          </PaperButton>
        </div>
      )}
    </div>
  );
}
