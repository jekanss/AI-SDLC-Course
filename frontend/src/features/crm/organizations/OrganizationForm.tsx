import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { applyServerErrors, fieldErrorText, formErrorText } from "@/shared/lib/forms";
import { Field } from "@/shared/ui/Field";
import { FormDialog } from "@/shared/ui/FormDialog";
import { useMessages } from "@/shared/ui/Messages";
import { TextArea, TextInput } from "@/shared/ui/TextInput";
import { useIndustries, useOrganization, useSaveOrganization, type OrganizationDetail } from "./queries";

/** The same rules as the API's. */
export const organizationSchema = z.object({
  name: z.string().trim().min(1, "required").max(200, "too_long"),
  website: z.string().trim().max(500, "too_long"),
  industry: z.string().trim().max(100, "too_long"),
  notes: z.string().trim().max(5000, "too_long"),
});

type Values = z.input<typeof organizationSchema>;
const FIELDS = ["name", "website", "industry", "notes"] as const;

/** `acme.com` becomes `https://acme.com`; a website with its scheme is left alone. */
export function withScheme(website: string): string {
  const trimmed = website.trim();
  if (!trimmed) return trimmed;
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const blank = (text: string) => (text.trim() === "" ? null : text.trim());

type BodyProps = {
  initial: OrganizationDetail | null;
  onClose: () => void;
  onSaved?: (organization: OrganizationDetail) => void;
};

function OrganizationFormBody({ initial, onClose, onSaved }: BodyProps) {
  const { t } = useTranslation("organizations");
  const { show } = useMessages();
  const save = useSaveOrganization();
  const industries = useIndustries();
  const listId = `industries${useId().replace(/:/g, "")}`;

  const form = useForm<Values>({
    resolver: zodResolver(organizationSchema),
    mode: "onTouched",
    defaultValues: {
      name: initial?.name ?? "",
      website: initial?.website ?? "",
      industry: initial?.industry ?? "",
      notes: initial?.notes ?? "",
    },
  });
  const { register, handleSubmit, formState, setError, setValue } = form;
  const error = (name: (typeof FIELDS)[number]) => fieldErrorText(t, formState.errors[name]);

  const submit = handleSubmit(async (values) => {
    const website = withScheme(values.website);
    if (website !== values.website.trim()) setValue("website", website);
    try {
      const saved = await save.mutateAsync({
        id: initial?.id,
        values: {
          name: values.name.trim(),
          website: blank(website),
          industry: blank(values.industry),
          notes: blank(values.notes),
        },
      });
      show({ text: t("crm:saved.organization") });
      onClose();
      onSaved?.(saved);
    } catch (caught) {
      applyServerErrors(caught, setError, FIELDS);
    }
  });

  const serverError = formErrorText(t, save.error, FIELDS);

  return (
    <FormDialog
      open
      title={initial ? t("edit") : t("new")}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submit}
      onClose={onClose}
      error={serverError}
    >
      <Field label={t("fields.name")} required error={error("name")}>
        {(control) => <TextInput {...control} {...register("name")} autoComplete="off" translate="no" />}
      </Field>
      <Field label={t("fields.website")} error={error("website")} hint={t("websiteHint")}>
        {(control) => (
          <TextInput
            {...control}
            {...register("website", {
              onBlur: (event) => {
                const fixed = withScheme(event.target.value);
                if (fixed !== event.target.value.trim()) setValue("website", fixed, { shouldDirty: true });
              },
            })}
            inputMode="url"
            autoComplete="off"
            translate="no"
          />
        )}
      </Field>
      <Field label={t("fields.industry")} error={error("industry")}>
        {(control) => (
          <>
            <TextInput {...control} {...register("industry")} list={listId} autoComplete="off" translate="no" />
            <datalist id={listId}>
              {(industries.data ?? []).map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label={t("fields.notes")} error={error("notes")}>
        {(control) => <TextArea {...control} {...register("notes")} rows={4} translate="no" />}
      </Field>
    </FormDialog>
  );
}

type Props = {
  /** The organization to edit; a new one when left out. */
  id?: number | null;
  onClose: () => void;
  onSaved?: (organization: OrganizationDetail) => void;
};

export function OrganizationFormDialog({ id = null, onClose, onSaved }: Props) {
  const existing = useOrganization(id);
  if (id !== null && !existing.data) return null;
  return <OrganizationFormBody key={id ?? "new"} initial={existing.data ?? null} onClose={onClose} onSaved={onSaved} />;
}
