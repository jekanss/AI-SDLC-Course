/**
 * Starts i18n with every namespace: the frame's `common`, and one for each
 * feature folder. It lives in `app/` so that `shared/` never imports a feature.
 */
import * as activities from "@/features/crm/activities";
import * as crm from "@/features/crm/common";
import * as contacts from "@/features/crm/contacts";
import * as dashboard from "@/features/crm/dashboard";
import * as deals from "@/features/crm/deals";
import * as organizations from "@/features/crm/organizations";
import * as pipeline from "@/features/crm/pipeline";
import { initI18n } from "@/shared/i18n";

const parts = { activities, crm, contacts, dashboard, deals, organizations, pipeline };

export const NAMESPACES = Object.keys(parts);

initI18n(
  Object.fromEntries(Object.entries(parts).map(([ns, part]) => [ns, { en: part.textsEn, es: part.textsEs }])),
);
