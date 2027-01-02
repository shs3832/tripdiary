import type { ComponentPropsWithRef, ReactNode } from "react";
import styles from "./paper-text-field.module.css";

type FieldProps = {
  id: string;
  label: string;
  value: string;
  hint?: string;
  error?: string;
  onChange: (value: string) => void;
};

function Field({
  id, label, required, hint, error, children,
}: Pick<FieldProps, "id" | "label" | "hint" | "error"> & { required?: boolean; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}{required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && <p className={styles.hint} id={`${id}-hint`}>{hint}</p>}
      {error && <p className={styles.error} id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

function descriptionIds({ id, hint, error }: Pick<FieldProps, "id" | "hint" | "error">, describedBy?: string) {
  return [hint && `${id}-hint`, error && `${id}-error`, describedBy].filter(Boolean).join(" ") || undefined;
}

type PaperTextFieldProps = Omit<ComponentPropsWithRef<"input">, "onChange" | "defaultValue"> &
  FieldProps & { leadingIcon?: ReactNode };

export function PaperTextField({
  id, label, value, required, hint, error, leadingIcon, className, onChange,
  "aria-invalid": invalid, "aria-describedby": describedBy, "aria-required": ariaRequired, ...props
}: PaperTextFieldProps) {
  return (
    <Field id={id} label={label} required={required || ariaRequired === true || ariaRequired === "true"} hint={hint} error={error}>
      <div className={styles.control}>
        <input
          {...props}
          id={id}
          className={`${styles.surface} ${styles.input} ${leadingIcon ? styles.withIcon : ""} ${className ?? ""}`}
          required={required}
          value={value}
          aria-required={ariaRequired}
          aria-invalid={error ? true : invalid}
          aria-describedby={descriptionIds({ id, hint, error }, describedBy)}
          onChange={(event) => onChange(event.target.value)}
        />
        {leadingIcon && <span className={styles.icon} aria-hidden="true">{leadingIcon}</span>}
      </div>
    </Field>
  );
}

type PaperTextareaProps = Omit<ComponentPropsWithRef<"textarea">, "onChange" | "defaultValue"> & FieldProps;

export function PaperTextarea({
  id, label, value, required, hint, error, className, onChange,
  "aria-invalid": invalid, "aria-describedby": describedBy, ...props
}: PaperTextareaProps) {
  return (
    <Field id={id} label={label} required={required} hint={hint} error={error}>
      <textarea
        {...props}
        id={id}
        className={`${styles.surface} ${styles.textarea} ${className ?? ""}`}
        required={required}
        value={value}
        aria-invalid={error ? true : invalid}
        aria-describedby={descriptionIds({ id, hint, error }, describedBy)}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
