/**
 * The delete confirmation's sentences, from the spec's delete table. A sentence
 * whose count is zero is left out.
 */
import type { TFunction } from "i18next";
import type { ActivityType } from "./stages";

export type DeleteTarget =
  | { kind: "organization"; name: string; counts: { contacts: number; deals: number } }
  | { kind: "contact"; name: string; counts: { activities: number; deals: number } }
  | { kind: "deal"; name: string; counts: { activities: number } }
  | { kind: "activity"; type: ActivityType };

export function deleteMessage(target: DeleteTarget, t: TFunction): string {
  if (target.kind === "activity") return t(`crm:delete.activity.${target.type}`);

  const sentences = [t("crm:delete.question", { name: target.name })];
  if (target.kind === "organization") {
    const { contacts, deals } = target.counts;
    const things = [
      contacts > 0 ? t("crm:delete.contacts", { count: contacts }) : null,
      deals > 0 ? t("crm:delete.deals", { count: deals }) : null,
    ].filter((thing): thing is string => thing !== null);
    if (things.length > 0) {
      const joined = things.length === 2 ? t("crm:delete.and", { first: things[0], second: things[1] }) : things[0];
      sentences.push(t("crm:delete.organizationKept", { things: joined, count: contacts + deals }));
    }
  } else if (target.kind === "contact") {
    const { activities, deals } = target.counts;
    if (activities > 0) sentences.push(t("crm:delete.contactActivities", { count: activities }));
    if (deals > 0) sentences.push(t("crm:delete.contactDeals", { count: deals }));
  } else if (target.counts.activities > 0) {
    sentences.push(t("crm:delete.dealActivities", { count: target.counts.activities }));
  }
  return sentences.join(" ");
}
