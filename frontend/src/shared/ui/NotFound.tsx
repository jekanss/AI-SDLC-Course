import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { usePageReady } from "@/shared/lib/pageReady";
import { PageHeader } from "./PageHeader";
import { Panel } from "./Panel";
import styles from "./NotFound.module.css";

/** "Page not found", for unknown addresses and for record ids that don't exist. */
export function NotFound() {
  const { t } = useTranslation();
  useDocumentTitle(t("notFound.title"));
  usePageReady(true);
  return (
    <>
      <PageHeader title={t("notFound.title")} />
      <Panel className={styles.panel}>
        <p>{t("notFound.text")}</p>
        <Link to="/" className={styles.link}>
          {t("notFound.link")}
        </Link>
      </Panel>
    </>
  );
}
