import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog } from "./Dialog";
import styles from "./FormDialog.module.css";

type Props = {
  open: boolean;
  title: ReactNode;
  /** True when something was typed, so closing asks "Discard changes?" first. */
  dirty: boolean;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  /** An error that isn't about one field, such as a server error. */
  error?: string | null;
  submitLabel?: string;
  children: ReactNode;
};

/**
 * A form in a dialog. Escape and Cancel close it without saving, after asking
 * when something was typed. Save is disabled while saving, and the form keeps
 * what was typed if the save fails.
 */
export function FormDialog({ open, title, dirty, saving, onSubmit, onClose, error, submitLabel, children }: Props) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);

  const requestClose = () => {
    if (saving) return;
    if (dirty) setAsking(true);
    else onClose();
  };

  return (
    <>
      <Dialog open={open} onRequestClose={requestClose} title={title}>
        <form noValidate onSubmit={onSubmit} className={styles.form}>
          {error ? (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          ) : null}
          {children}
          <div className={styles.footer}>
            <Button variant="secondary" onClick={requestClose}>
              {t("actions.cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? t("actions.saving") : (submitLabel ?? t("actions.save"))}
            </Button>
          </div>
        </form>
      </Dialog>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t("discard.title")}
        description={t("discard.text")}
        confirmLabel={t("discard.confirm")}
        cancelLabel={t("discard.keep")}
        onConfirm={() => {
          setAsking(false);
          onClose();
        }}
      />
    </>
  );
}
