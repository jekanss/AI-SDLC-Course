export * from "./stages";
export { StageBadge, StatusBadge, LateBadge } from "./badges";
export { initials } from "./initials";
export { deleteMessage, type DeleteTarget } from "./deleteMessage";
export { ConfirmDelete, type DeleteRequest } from "./ConfirmDelete";
export {
  fetchOptions,
  keys,
  PLURAL,
  parseId,
  recordPath,
  type ContactOption,
  type Notice,
  type Option,
  type Author,
  type Plural,
  type RecordKind,
  type Ref,
} from "./records";
export { AddedBy, localDay } from "./AddedBy";
export { RecordTable, useListState } from "./RecordTable";
export { CloseDate, Data, Money, Percent, RecordLink, RefLink } from "./cells";
export { Details, type Detail } from "./Details";
export { DealsTable, miniTableStyles } from "./DealsTable";
export { useCounts, type Counts } from "./useCounts";
export { useDealNotice } from "./useDealNotice";
export { default as textsEn } from "./i18n/en.json";
export { default as textsEs } from "./i18n/es.json";
