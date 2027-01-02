import type { ReactNode } from "react";
import { PaperSpinner } from "./paper-button";
import styles from "./paper-feedback.module.css";

export function PaperPageState({ message, loading, illustration, children }: {
  message: string;
  loading?: boolean;
  illustration?: ReactNode;
  children?: ReactNode;
}) {
  const illustrated = !loading && Boolean(illustration);

  return (
    <div className={illustrated ? `${styles.pageState} ${styles.illustrated}` : styles.pageState}>
      {illustrated && illustration}
      {loading ? (
        <>
          <div className={styles.skeleton} aria-hidden="true"><span /><span /><span /></div>
          <p className={styles.loadingStatus} role="status">
            <PaperSpinner />
            {message}
          </p>
        </>
      ) : <p role="alert">{message}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
