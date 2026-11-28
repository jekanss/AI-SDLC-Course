/**
 * Form errors. The zod schemas use the API's field codes as their messages
 * ("required", "too_long"…), so the same words show for an error found in the
 * browser and one sent back by the server.
 */
import type { TFunction } from "i18next";
import type { FieldError, FieldValues, Path, UseFormSetError } from "react-hook-form";
import { z } from "zod";
import { isApiError } from "@/shared/api/client";
import { parseIsoDate } from "./dates";

const FIELD_CODES = new Set([
  "required",
  "too_long",
  "invalid_email",
  "invalid_url",
  "out_of_range",
  "invalid_choice",
  "not_found",
  "invalid",
  "unknown_field",
  "invalid_date",
  "whole_number",
]);

/** The message for a field's error, in the current language. */
export function fieldErrorText(
  t: TFunction,
  error: FieldError | undefined | null,
  range?: { min: string; max: string },
): string | null {
  if (!error) return null;
  const code = error.message && FIELD_CODES.has(error.message) ? error.message : "invalid";
  if (code === "invalid_date") return t("common:fieldErrors.invalid_date", { example: t("common:date.example") });
  if (code === "out_of_range" && range) return t("common:fieldErrors.out_of_range_between", range);
  return t(`common:fieldErrors.${code}`);
}

/** The message for an error that isn't about one field. */
export function errorText(t: TFunction, error: unknown): string {
  if (isApiError(error)) {
    const known = ["validation", "not_found", "server_error", "method_not_allowed", "network", "invalid_host"];
    return t(`common:errors.${known.includes(error.code) ? error.code : "unknown"}`);
  }
  return t("common:errors.unknown");
}

/**
 * Shows the server's field errors under their fields. Returns true when every
 * error found a field, so nothing else needs saying.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
  rename: Record<string, string> = {},
): boolean {
  if (!isApiError(error) || error.code !== "validation") return false;
  let all = true;
  let first = true;
  for (const [name, code] of Object.entries(error.fields)) {
    const field = rename[name] ?? name;
    if (fields.includes(field)) {
      setError(field as Path<T>, { type: "server", message: code }, { shouldFocus: first });
      first = false;
    } else {
      all = false;
    }
  }
  return all && Object.keys(error.fields).length > 0;
}

/**
 * The error to show above a form: nothing when every field error has its field,
 * since those show under the fields.
 */
export function formErrorText(
  t: TFunction,
  error: unknown,
  fields: readonly string[],
  rename: Record<string, string> = {},
): string | null {
  if (!error) return null;
  if (isApiError(error) && error.code === "validation") {
    const names = Object.keys(error.fields).map((name) => rename[name] ?? name);
    if (names.length > 0 && names.every((name) => fields.includes(name))) return null;
  }
  return errorText(t, error);
}

/** A date field's value: `YYYY-MM-DD`, or empty when it may be left out. */
export function dateSchema({ required }: { required: boolean }) {
  return z.string().superRefine((value, context) => {
    if (value.trim() === "") {
      if (required) context.addIssue({ code: "custom", message: "required" });
      return;
    }
    if (parseIsoDate(value) === null) context.addIssue({ code: "custom", message: "invalid_date" });
  });
}

/** A whole number typed in a field, between `min` and `max`. */
export function wholeNumberSchema(min: number, max: number) {
  return z.string().superRefine((value, context) => {
    const text = value.replace(/[\s,]/g, "");
    if (text === "") {
      context.addIssue({ code: "custom", message: "required" });
      return;
    }
    if (!/^-?\d+$/.test(text)) {
      context.addIssue({ code: "custom", message: "whole_number" });
      return;
    }
    const number = Number(text);
    if (number < min || number > max) context.addIssue({ code: "custom", message: "out_of_range" });
  });
}

/** The number in a field that passed `wholeNumberSchema`. */
export const wholeNumber = (value: string) => Number(value.replace(/[\s,]/g, ""));
