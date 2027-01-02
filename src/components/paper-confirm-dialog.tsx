import { type ReactNode, type Ref, useId } from "react";
import { PaperButton } from "./paper-button";
import styles from "./paper-dialog.module.css";

export function PaperConfirmDialog({
  ref, title, description, cancelLabel, cancelAutoFocus, confirmLabel, destructive, emphasizeConfirm, onConfirm,
}: {
  ref: Ref<HTMLDialogElement>;
  title: string;
  description?: ReactNode;
  cancelLabel: string;
  cancelAutoFocus?: boolean;
  confirmLabel: string;
  destructive?: boolean;
  emphasizeConfirm?: boolean;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const emphasizeCancel = !destructive && !emphasizeConfirm;

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}>
      <h2 id={titleId}>{title}</h2>
      {typeof description === "string" ? (
        <p id={descriptionId} className={styles.context}>{description}</p>
      ) : description && <div id={descriptionId}>{description}</div>}
      <form method="dialog" className={destructive ? styles.actions : `${styles.actions} ${styles.stackedActions}`}>
        <PaperButton type="submit" variant={emphasizeCancel ? "primary" : "secondary"} autoFocus={cancelAutoFocus}>
          {cancelLabel}
        </PaperButton>
        <PaperButton variant={destructive ? "danger" : emphasizeCancel ? "secondary" : "primary"} onClick={onConfirm}>
          {confirmLabel}
        </PaperButton>
      </form>
    </dialog>
  );
}
