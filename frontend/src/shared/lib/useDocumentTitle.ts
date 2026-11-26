import { useEffect } from "react";
import { useTranslation } from "react-i18next";

/** Sets the document title, such as "Deals · Accountable". */
export function useDocumentTitle(page: string | null | undefined) {
  const { t } = useTranslation();
  useEffect(() => {
    if (page) document.title = t("app.title", { page });
  }, [page, t]);
}
