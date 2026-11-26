import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import styles from "./Field.module.css";

/** The props a control needs to be linked to its label, hint and error. */
export type ControlProps = {
  id: string;
  "aria-invalid": boolean | undefined;
  "aria-describedby": string | undefined;
  "aria-required": boolean | undefined;
};

type Props = {
  label: ReactNode;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  id?: string;
  className?: string;
  /** The control, given the props that link it to its label; `labelId` is for a combobox. */
  children: (control: ControlProps, label: { labelId: string }) => ReactNode;
};

/**
 * A visible label, the "required" mark in words and with an asterisk, and the
 * error under the field, linked to it and announced.
 */
export function Field({ label, required = false, error, hint, id: givenId, className, children }: Props) {
  const { t } = useTranslation();
  const autoId = useId();
  const id = givenId ?? `field${autoId.replace(/:/g, "")}`;
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={[styles.field, className ?? ""].join(" ")}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={id} id={labelId}>
          {label}
        </label>
        {required ? (
          <span className={styles.required}>
            <span aria-hidden="true">*</span> {t("field.required")}
          </span>
        ) : null}
      </div>
      {children(
        {
          id,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": describedBy,
          "aria-required": required || undefined,
        },
        { labelId },
      )}
      {hint ? (
        <p className={styles.hint} id={hintId}>
          {hint}
        </p>
      ) : null}
      <p className={styles.error} id={errorId} aria-live="polite">
        {error ?? ""}
      </p>
    </div>
  );
}
