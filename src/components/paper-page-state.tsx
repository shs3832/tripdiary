import type { ReactNode } from "react";
import { PaperSpinner } from "./paper-button";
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
            <PaperSpinner />
            {message}
          </p>
        </>
      ) : <p role="alert">{message}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
