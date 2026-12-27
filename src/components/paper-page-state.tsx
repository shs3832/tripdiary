import type { ReactNode } from "react";
import paperButton from "./paper-button.module.css";
import styles from "./paper-feedback.module.css";

export function PaperPageState({ message, loading, children }: {
  message: string;
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={styles.pageState}>
      {loading ? (
        <>
          <div className={styles.skeleton} aria-hidden="true"><span /><span /><span /></div>
          <p role="status">
            <span className={`${paperButton.icon} ${paperButton.loadingIcon}`} aria-hidden="true" />
            {message}
          </p>
        </>
      ) : <p role="alert">{message}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
