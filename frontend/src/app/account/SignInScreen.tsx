import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { isAuthError, type AuthErrorCode } from "@/shared/auth/provider";
import { signIn, useSession } from "@/shared/auth/session";
import { fieldErrorText } from "@/shared/lib/forms";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { TextInput } from "@/shared/ui/TextInput";
import { LanguageSwitcher } from "../frame/LanguageSwitcher";
import styles from "./SignInScreen.module.css";

/** The API's rule for an email address, as the record forms use it. */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "required")
    .refine((value) => value === "" || EMAIL.test(value), "invalid_email"),
  // Taken as typed: a password isn't trimmed.
  password: z.string().min(1, "required"),
});

type Values = z.input<typeof schema>;

/**
 * The sign-in screen, shown in place of the page at any address while signed
 * out: the wordmark, the email and password, and the language switcher under
 * the panel. It has no side menu or top bar.
 */
export function SignInScreen() {
  const { t } = useTranslation();
  const { ended } = useSession();
  const titleId = `sign-in${useId().replace(/:/g, "")}`;
  const [failure, setFailure] = useState<AuthErrorCode | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { email: "", password: "" },
  });
  const { register, handleSubmit, formState, setValue, setFocus } = form;
  useDocumentTitle(t("signIn.title"));

  const submit = handleSubmit(async ({ email, password }) => {
    setFailure(null);
    try {
      await signIn(email.trim(), password);
    } catch (caught) {
      const code = isAuthError(caught) ? caught.code : "unreachable";
      setFailure(code);
      if (code === "invalid_credentials") {
        setValue("password", "");
        setFocus("password");
      }
    }
  });

  return (
    <main id="content" className={styles.page}>
      <div className={styles.column}>
        <section className={styles.panel} aria-labelledby={titleId}>
          <div className={styles.brand}>
            <span className={styles.mark} aria-hidden="true">
              <Check />
            </span>
            <span className={styles.wordmark}>{t("app.name")}</span>
          </div>
          <p className={styles.tagline}>{t("app.tagline")}</p>
          <h1 className={styles.title} id={titleId}>
            {t("signIn.title")}
          </h1>
          {ended ? (
            <p className={styles.ended} role="status">
              {t("signIn.ended")}
            </p>
          ) : null}
          <form className={styles.form} onSubmit={submit} noValidate>
            <Field label={t("signIn.email")} required error={fieldErrorText(t, formState.errors.email)}>
              {(props) => (
                <TextInput {...props} {...register("email")} type="email" autoComplete="username" translate="no" />
              )}
            </Field>
            <Field label={t("signIn.password")} required error={fieldErrorText(t, formState.errors.password)}>
              {(props) => (
                <TextInput {...props} {...register("password")} type="password" autoComplete="current-password" />
              )}
            </Field>
            <p className={styles.failure} role="alert">
              {failure ? t(`signIn.${failure}`) : ""}
            </p>
            <Button variant="primary" type="submit" className={styles.submit} disabled={formState.isSubmitting}>
              {formState.isSubmitting ? t("signIn.signingIn") : t("signIn.submit")}
            </Button>
            <p className={styles.note}>{t("signIn.noAccount")}</p>
          </form>
        </section>
        <LanguageSwitcher surface="page" />
      </div>
    </main>
  );
}
