import type { ReactNode } from "react";
import styles from "./paper-feedback.module.css";

export function PaperInlineNotice({ message, className, children }: {
  message: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`${styles.panel} ${styles.inlineNotice} ${className ?? ""}`}>
      <p role="alert">{message}</p>
      {children}
    </div>
  );
}
