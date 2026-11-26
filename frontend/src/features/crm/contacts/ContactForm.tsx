import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { applyServerErrors, fieldErrorText, formErrorText } from "@/shared/lib/forms";
import { Field } from "@/shared/ui/Field";
import { FormDialog } from "@/shared/ui/FormDialog";
import { useMessages } from "@/shared/ui/Messages";
import { RecordPicker } from "@/shared/ui/RecordPicker";
import { Select } from "@/shared/ui/Select";
import { TextInput } from "@/shared/ui/TextInput";
import { fetchOptions, keys, STATUSES, type Option, type Status } from "@/features/crm/common";
import { useContact, useSaveContact, type ContactDetail } from "./queries";
import formStyles from "@/shared/ui/FormDialog.module.css";

/** The API's rule for an email address. */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "required").max(200, "too_long"),
  email: z
    .string()
    .trim()
    .max(320, "too_long")
    .refine((value) => value === "" || EMAIL.test(value), "invalid_email"),
  phone: z.string().trim().max(50, "too_long"),
  job_title: z.string().trim().max(200, "too_long"),
  organization: z.object({ id: z.number(), name: z.string() }).nullable(),
  status: z.enum(STATUSES, "invalid_choice"),
});

type Values = z.input<typeof contactSchema>;
const FIELDS = ["name", "email", "phone", "job_title", "organization", "status"] as const;
const blank = (text: string) => (text.trim() === "" ? null : text.trim());

export type ContactDefaults = { organization?: Option | null };

type BodyProps = {
  initial: ContactDetail | null;
  defaults?: ContactDefaults;
  onClose: () => void;
  onSaved?: (contact: ContactDetail) => void;
};

function ContactFormBody({ initial, defaults, onClose, onSaved }: BodyProps) {
  const { t } = useTranslation("contacts");
  const { show } = useMessages();
  const save = useSaveContact();
  const form = useForm<Values>({
    resolver: zodResolver(contactSchema),
    mode: "onTouched",
    defaultValues: {
      name: initial?.name ?? "",
      email: initial?.email ?? "",
      phone: initial?.phone ?? "",
      job_title: initial?.job_title ?? "",
      organization: initial ? initial.organization : (defaults?.organization ?? null),
      status: (initial?.status ?? "lead") as Status,
    },
  });
  const { register, handleSubmit, formState, setError, control } = form;
  const error = (name: (typeof FIELDS)[number]) => fieldErrorText(t, formState.errors[name] as never);

  const submit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({
        id: initial?.id,
        values: {
          name: values.name.trim(),
          email: blank(values.email),
          phone: blank(values.phone),
          job_title: blank(values.job_title),
          organization_id: values.organization?.id ?? null,
          status: values.status,
        },
      });
      show({ text: t("crm:saved.contact") });
      onClose();
      onSaved?.(saved);
    } catch (caught) {
      applyServerErrors(caught, setError, FIELDS, { organization_id: "organization" });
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
      error={formErrorText(t, save.error, FIELDS, { organization_id: "organization" })}
    >
      <Field label={t("fields.name")} required error={error("name")}>
        {(props) => <TextInput {...props} {...register("name")} autoComplete="off" translate="no" />}
      </Field>
      <div className={formStyles.row}>
        <Field label={t("fields.email")} error={error("email")}>
          {(props) => <TextInput {...props} {...register("email")} type="email" autoComplete="off" translate="no" />}
        </Field>
        <Field label={t("fields.phone")} error={error("phone")}>
          {(props) => <TextInput {...props} {...register("phone")} type="tel" autoComplete="off" translate="no" />}
        </Field>
      </div>
      <Field label={t("fields.jobTitle")} error={error("job_title")}>
        {(props) => <TextInput {...props} {...register("job_title")} autoComplete="off" translate="no" />}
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
        <Field label={t("fields.status")} required error={error("status")}>
          {(props) => (
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select
                  {...props}
                  ref={field.ref}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  options={STATUSES.map((status) => ({ value: status, label: t(`common:statuses.${status}`) }))}
                />
              )}
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}

type Props = {
  /** The contact to edit; a new one when left out. */
  id?: number | null;
  defaults?: ContactDefaults;
  onClose: () => void;
  onSaved?: (contact: ContactDetail) => void;
};

export function ContactFormDialog({ id = null, defaults, onClose, onSaved }: Props) {
  const existing = useContact(id);
  if (id !== null && !existing.data) return null;
  return (
    <ContactFormBody
      key={id ?? "new"}
      initial={existing.data ?? null}
      defaults={defaults}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
