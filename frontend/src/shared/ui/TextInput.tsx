import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import styles from "./TextInput.module.css";

type InputProps = InputHTMLAttributes<HTMLInputElement> & { mono?: boolean };

/** 40 px high, on the `line` background with no border. It turns white on focus. */
export const TextInput = forwardRef<HTMLInputElement, InputProps>(function TextInput(
  { className, mono = false, type = "text", ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      className={[styles.input, mono ? styles.mono : "", className ?? ""].join(" ")}
      {...rest}
    />
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { className, rows = 4, ...rest },
  ref,
) {
  return (
    <textarea ref={ref} rows={rows} className={[styles.input, styles.area, className ?? ""].join(" ")} {...rest} />
  );
});
