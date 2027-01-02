import type { ReactNode } from "react";
import { PaperSpinner } from "./paper-button";
import styles from "./paper-feedback.module.css";

export function PaperPageState({ message, loading, loadingIndicator = "skeleton", illustration, children }: {
  message: string;
  loading?: boolean;
  loadingIndicator?: "skeleton" | "spinner";
  illustration?: ReactNode;
  children?: ReactNode;
}) {
  const illustrated = !loading && Boolean(illustration);
  const showSkeleton = loading && loadingIndicator === "skeleton";

  return (
    <div className={illustrated ? `${styles.pageState} ${styles.illustrated}` : styles.pageState}>
      {illustrated && illustration}
      {loading ? (
        <>
          {showSkeleton && <div className={styles.skeleton} aria-hidden="true"><span /><span /><span /></div>}
          <p className={showSkeleton ? styles.loadingStatus : undefined} role="status">
            <PaperSpinner />
            {message}
          </p>
        </>
      ) : <p role="alert">{message}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
