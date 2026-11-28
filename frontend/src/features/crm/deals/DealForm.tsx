import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  applyServerErrors,
  dateSchema,
  fieldErrorText,
  formErrorText,
  wholeNumber,
  wholeNumberSchema,
} from "@/shared/lib/forms";
import { useFormat } from "@/shared/lib/format";
import { DateField } from "@/shared/ui/DateField";
import { Field } from "@/shared/ui/Field";
import { FormDialog } from "@/shared/ui/FormDialog";
import { useMessages } from "@/shared/ui/Messages";
import { RecordPicker } from "@/shared/ui/RecordPicker";
import { Select } from "@/shared/ui/Select";
import { TextInput } from "@/shared/ui/TextInput";
import {
  fetchOptions,
  keys,
  STAGES,
  useDealNotice,
  USUAL_PROBABILITY,
  type ContactOption,
  type Option,
  type Stage,
} from "@/features/crm/common";
import { useDeal, useSaveDeal, type DealDetail } from "./queries";
import formStyles from "@/shared/ui/FormDialog.module.css";
import styles from "./DealForm.module.css";

export const MAX_VALUE = 1_000_000_000;

const ref = z.object({ id: z.number(), name: z.string() });

/** The same rules as the API's. */
export const dealSchema = z.object({
  name: z.string().trim().min(1, "required").max(200, "too_long"),
  organization: ref.nullable(),
  contact: ref.extend({ organization: ref.nullable() }).nullable(),
  stage: z.enum(STAGES, "invalid_choice"),
  value: wholeNumberSchema(0, MAX_VALUE),
  probability: wholeNumberSchema(0, 100),
  close_date: dateSchema({ required: true }),
});

type Values = z.input<typeof dealSchema>;
const FIELDS = ["name", "organization", "contact", "stage", "value", "probability", "close_date"] as const;
const RENAME = { organization_id: "organization", contact_id: "contact" };

export type DealDefaults = {
  stage?: Stage;
  organization?: Option | null;
  contact?: ContactOption | null;
};

type BodyProps = {
  initial: DealDetail | null;
  defaults?: DealDefaults;
  onClose: () => void;
  onSaved?: (deal: DealDetail) => void;
};

/** The form's first values when editing a deal: what it has now. */
function valuesOf(deal: DealDetail): Values {
  return {
    name: deal.name,
    organization: deal.organization,
    contact: deal.contact ? { id: deal.contact.id, name: deal.contact.name, organization: deal.organization } : null,
    stage: deal.stage,
    value: String(deal.value),
    probability: String(deal.probability),
    close_date: deal.close_date,
  };
}

/** The form's first values for a new deal: the given defaults, and the stage's usual probability. */
function newValues(defaults?: DealDefaults): Values {
  const stage = defaults?.stage ?? "new";
  return {
    name: "",
    organization: defaults?.organization ?? null,
    contact: defaults?.contact ?? null,
    stage,
    value: "",
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: "",
  };
}

/** The values the API takes, from what was typed. */
function toBody(values: Values) {
  return {
    name: values.name.trim(),
    organization_id: values.organization?.id ?? null,
    contact_id: values.contact?.id ?? null,
    stage: values.stage,
    value: wholeNumber(values.value),
    probability: wholeNumber(values.probability),
    close_date: values.close_date,
  };
}

function DealFormBody({ initial, defaults, onClose, onSaved }: BodyProps) {
  const { t } = useTranslation("deals");
  const format = useFormat();
  const { show } = useMessages();
  const showNotice = useDealNotice();
  const save = useSaveDeal();

  const { register, handleSubmit, formState, setError, control, setValue, getValues } = useForm<Values>({
    resolver: zodResolver(dealSchema),
    mode: "onTouched",
    defaultValues: initial ? valuesOf(initial) : newValues(defaults),
  });
  const ranges = {
    value: { min: format.money(0), max: format.money(MAX_VALUE) },
    probability: { min: "0", max: "100" },
  };
  const error = (name: (typeof FIELDS)[number]) =>
    fieldErrorText(
      t,
      formState.errors[name] as never,
      name === "value" || name === "probability" ? ranges[name] : undefined,
    );

  const submit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({
        id: initial?.id,
        values: toBody(values),
      });
      show({ text: t("crm:saved.deal") });
      showNotice(saved.deal.id, saved.notice);
      onClose();
      onSaved?.(saved.deal);
    } catch (caught) {
      applyServerErrors(caught, setError, FIELDS, RENAME);
    }
  });

  return (
    <FormDialog
      open
      title={initial ? t("edit") : t("new")}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submit}
      onClose={onClose}
      error={formErrorText(t, save.error, FIELDS, RENAME)}
    >
      <Field label={t("fields.name")} required error={error("name")}>
        {(props) => <TextInput {...props} {...register("name")} autoComplete="off" translate="no" />}
      </Field>
      <div className={formStyles.row}>
        <Field label={t("fields.organization")} error={error("organization")}>
          {(props, { labelId }) => (
            <Controller
              control={control}
              name="organization"
              render={({ field }) => (
                <RecordPicker<Option>
                  {...props}
                  labelId={labelId}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  queryKey={keys.options("organizations")}
                  fetchOptions={(q) => fetchOptions("organizations", q)}
                  noneLabel={t("noOrganization")}
                />
              )}
            />
          )}
        </Field>
        <Field label={t("fields.contact")} error={error("contact")}>
          {(props, { labelId }) => (
            <Controller
              control={control}
              name="contact"
              render={({ field }) => (
                <RecordPicker<ContactOption>
                  {...props}
                  labelId={labelId}
                  value={field.value}
                  onChange={(contact) => {
                    field.onChange(contact);
                    // A main contact's organization fills in an empty organization.
                    if (contact?.organization && !getValues("organization")) {
                      setValue("organization", contact.organization, { shouldDirty: true });
                    }
                  }}
                  onBlur={field.onBlur}
                  queryKey={keys.options("contacts")}
                  fetchOptions={(q) => fetchOptions<ContactOption>("contacts", q)}
                  noneLabel={t("noContact")}
                  describe={(contact) => contact.organization?.name}
                />
              )}
            />
          )}
        </Field>
      </div>
      <div className={formStyles.row}>
        <Field label={t("fields.stage")} required error={error("stage")}>
          {(props) => (
            <Controller
              control={control}
              name="stage"
              render={({ field }) => (
                <Select
                  {...props}
                  ref={field.ref}
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next);
                    // A new stage brings its usual probability, which can still be changed.
                    if (next !== field.value) {
                      setValue("probability", String(USUAL_PROBABILITY[next as Stage]), {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }
                  }}
                  onBlur={field.onBlur}
                  options={STAGES.map((value) => ({ value, label: t(`common:stages.${value}`) }))}
                />
              )}
            />
          )}
        </Field>
        <Field label={t("fields.closeDate")} required error={error("close_date")} hint={t("common:date.hint")}>
          {(props) => (
            <Controller
              control={control}
              name="close_date"
              render={({ field }) => (
                <DateField
                  {...props}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  fieldLabel={t("fields.closeDate")}
                />
              )}
            />
          )}
        </Field>
      </div>
      <div className={formStyles.row}>
        <Field label={t("fields.value")} required error={error("value")}>
          {(props) => (
            <span className={styles.affixed}>
              <span className={styles.prefix} aria-hidden="true">
                USD
              </span>
              <TextInput
                {...props}
                {...register("value")}
                inputMode="numeric"
                autoComplete="off"
                mono
                className={styles.withPrefix}
              />
            </span>
          )}
        </Field>
        <Field label={t("fields.probability")} required error={error("probability")}>
          {(props) => (
            <span className={styles.affixed}>
              <TextInput
                {...props}
                {...register("probability")}
                inputMode="numeric"
                autoComplete="off"
                mono
                className={styles.withSuffix}
              />
              <span className={styles.suffix} aria-hidden="true">
                %
              </span>
            </span>
          )}
        </Field>
      </div>
    </FormDialog>
  );
}

type Props = {
  /** The deal to edit; a new one when left out. */
  id?: number | null;
  defaults?: DealDefaults;
  onClose: () => void;
  onSaved?: (deal: DealDetail) => void;
};

export function DealFormDialog({ id = null, defaults, onClose, onSaved }: Props) {
  const existing = useDeal(id);
  if (id !== null && !existing.data) return null;
  return (
    <DealFormBody
      key={id ?? "new"}
      initial={existing.data ?? null}
      defaults={defaults}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
