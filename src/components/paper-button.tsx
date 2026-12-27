import Link from "next/link";
import type { ComponentPropsWithRef, ReactNode } from "react";
import styles from "./paper-button.module.css";

type ButtonVariant = "primary" | "secondary" | "danger";
type ButtonAppearance = {
  variant?: ButtonVariant;
  icon?: ReactNode;
};

type PaperButtonProps = ComponentPropsWithRef<"button"> & ButtonAppearance & { loading?: boolean };

export function PaperButton({
  type = "button", variant = "primary", className, disabled, loading, icon, children, ...props
}: PaperButtonProps) {
  return (
    <button {...props} type={type} className={`${styles[variant]} ${className ?? ""}`}
      disabled={disabled || loading} data-loading={loading || undefined} aria-busy={loading || undefined}>
      {loading ? <PaperSpinner /> : icon}
      {children}
    </button>
  );
}

export function PaperButtonLink({
  variant = "primary", className, icon, children, ...props
}: ComponentPropsWithRef<typeof Link> & ButtonAppearance) {
  return (
    <Link {...props} className={`${styles[variant]} ${className ?? ""}`}>
      {icon}
      {children}
    </Link>
  );
}

type PaperIconButtonProps = Omit<ComponentPropsWithRef<"button">, "children" | "aria-label"> & {
  "aria-label": string;
  variant?: "secondary" | "plain";
  icon?: ReactNode;
};

export function PaperIconButton({
  type = "button", variant = "secondary", className, icon, ...props
}: PaperIconButtonProps) {
  return (
    <button {...props} type={type}
      className={`${styles.iconButton} ${styles[variant]} ${className ?? ""}`}>
      {icon}
    </button>
  );
}

export function PaperButtonIcon({ name, className }: {
  name?: "plus" | "retry";
  className?: string;
}) {
  const icon = name === "plus" ? styles.plusIcon : name === "retry" ? styles.retryIcon : "";
  return <span className={`${styles.icon} ${icon} ${className ?? ""}`} aria-hidden="true" />;
}

export function PaperSpinner() {
  return <PaperButtonIcon className={styles.loadingIcon} />;
}
