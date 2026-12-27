import type { ReactNode } from "react";
import styles from "./paper-text-field.module.css";

type PaperTextFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  leadingIcon?: ReactNode;
  onChange: (value: string) => void;
};

export function PaperTextField({
  id, name, label, value, placeholder, required, error, leadingIcon, onChange,
}: PaperTextFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}{required && <span aria-hidden="true"> *</span>}
      </label>
      <div className={styles.control}>
        <input
          id={id}
          name={name}
          className={`${styles.surface} ${styles.input}${leadingIcon ? ` ${styles.withIcon}` : ""}`}
          required={required}
          value={value}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {leadingIcon && <span className={styles.icon} aria-hidden="true">{leadingIcon}</span>}
      </div>
      {error && <p className={styles.error} id={errorId}>{error}</p>}
    </div>
  );
}
