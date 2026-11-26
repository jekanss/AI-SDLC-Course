import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, StickyNote } from "lucide-react";
import { Controller, useForm, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { applyServerErrors, dateSchema, fieldErrorText, formErrorText } from "@/shared/lib/forms";
import { Button } from "@/shared/ui/Button";
import { Checkbox } from "@/shared/ui/Checkbox";
import { DateField } from "@/shared/ui/DateField";
import { Field } from "@/shared/ui/Field";
import { FormDialog } from "@/shared/ui/FormDialog";
import { useMessages } from "@/shared/ui/Messages";
import { TextArea } from "@/shared/ui/TextInput";
import { ToggleGroup } from "@/shared/ui/ToggleGroup";
import { ACTIVITY_TYPES, type ActivityType } from "@/features/crm/common";
import { useLogActivity, useUpdateActivity, type ActivityEntry, type TimelineOwner } from "./queries";
import styles from "./ActivityForm.module.css";

export const TYPE_ICONS: Record<ActivityType, typeof StickyNote> = { note: StickyNote, call: Phone, email: Mail };

export const activitySchema = z.object({
  type: z.enum(ACTIVITY_TYPES, "invalid_choice"),
  description: z.string().trim().min(1, "required").max(5000, "too_long"),
  occurred_on: dateSchema({ required: true }),
  follow_up_date: dateSchema({ required: false }),
  done: z.boolean(),
});

type Values = z.input<typeof activitySchema>;
const FIELDS = ["type", "description", "occurred_on", "follow_up_date", "done"] as const;

type FieldsProps = {
  control: Control<Values>;
  register: UseFormRegister<Values>;
  errors: FieldErrors<Values>;
  /** The edit dialog also has the Done checkbox. */
  withDone?: boolean;
  followUp: string;
};

function ActivityFields({ control, register, errors, withDone = false, followUp }: FieldsProps) {
  const { t } = useTranslation("activities");
  const error = (name: (typeof FIELDS)[number]) => fieldErrorText(t, errors[name]);
  return (
    <>
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <ToggleGroup<ActivityType>
            label={t("type")}
            value={field.value}
            onValueChange={field.onChange}
            options={ACTIVITY_TYPES.map((type) => {
              const Icon = TYPE_ICONS[type];
              return { value: type, label: t(`common:activityTypes.${type}`), icon: <Icon /> };
            })}
          />
        )}
      />
      <Field label={t("description")} required error={error("description")}>
        {(props) => <TextArea {...props} {...register("description")} rows={3} />}
      </Field>
      <div className={styles.dates}>
        <Field label={t("date")} required error={error("occurred_on")} hint={t("common:date.hint")}>
          {(props) => (
            <Controller
              control={control}
              name="occurred_on"
              render={({ field }) => (
                <DateField
                  {...props}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  fieldLabel={t("date")}
                />
              )}
            />
          )}
        </Field>
        <Field label={t("followUp")} error={error("follow_up_date")} hint={t("common:date.hint")}>
          {(props) => (
            <Controller
              control={control}
              name="follow_up_date"
              render={({ field }) => (
                <DateField
                  {...props}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  fieldLabel={t("followUp")}
                />
              )}
            />
          )}
        </Field>
      </div>
      {withDone && followUp.trim() !== "" ? (
        <Controller
          control={control}
          name="done"
          render={({ field }) => (
            <Checkbox checked={field.value} onCheckedChange={field.onChange} label={t("followUpDone")} />
          )}
        />
      ) : null}
    </>
  );
}

/** The values the API takes, from what was typed. */
function toBody(values: Values) {
  const followUp = values.follow_up_date.trim() === "" ? null : values.follow_up_date;
  return {
    type: values.type,
    description: values.description.trim(),
    occurred_on: values.occurred_on,
    follow_up_date: followUp,
    done: followUp ? values.done : false,
  };
}

/**
 * The **Log activity** form, inline above the timeline: Note is chosen, the date
 * is today, and the follow-up date is optional.
 */
export function LogActivityForm({ owner, today }: { owner: TimelineOwner; today: string }) {
  const { t } = useTranslation("activities");
  const { show } = useMessages();
  const log = useLogActivity();
  const empty: Values = { type: "note", description: "", occurred_on: today, follow_up_date: "", done: false };
  const { control, register, handleSubmit, formState, setError, reset, watch } = useForm<Values>({
    resolver: zodResolver(activitySchema),
    mode: "onTouched",
    defaultValues: empty,
  });

  const submit = handleSubmit(async (values) => {
    try {
      await log.mutateAsync({
        ...toBody(values),
        contact_id: owner.kind === "contact" ? owner.id : null,
        deal_id: owner.kind === "deal" ? owner.id : null,
      });
      reset(empty);
      show({ text: t("logged") });
    } catch (caught) {
      applyServerErrors(caught, setError, FIELDS);
    }
  });

  const error = formErrorText(t, log.error, FIELDS);
  return (
    <form noValidate onSubmit={submit} className={styles.form} aria-labelledby={`log-${owner.kind}-${owner.id}`}>
      <h3 id={`log-${owner.kind}-${owner.id}`} className="visually-hidden">
        {t("log")}
      </h3>
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
      <ActivityFields
        control={control}
        register={register}
        errors={formState.errors}
        followUp={watch("follow_up_date")}
      />
      <div className={styles.footer}>
        <Button variant="primary" type="submit" disabled={log.isPending}>
          {log.isPending ? t("common:actions.saving") : t("log")}
        </Button>
      </div>
    </form>
  );
}

/** Editing an activity, in a dialog. */
export function EditActivityDialog({ entry, onClose }: { entry: ActivityEntry; onClose: () => void }) {
  const { t } = useTranslation("activities");
  const { show } = useMessages();
  const update = useUpdateActivity();
  const { control, register, handleSubmit, formState, setError, watch } = useForm<Values>({
    resolver: zodResolver(activitySchema),
    mode: "onTouched",
    defaultValues: {
      type: entry.type,
      description: entry.description,
      occurred_on: entry.occurred_on,
      follow_up_date: entry.follow_up_date ?? "",
      done: entry.done,
    },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await update.mutateAsync({ id: entry.id, values: toBody(values) });
      show({ text: t("saved") });
      onClose();
    } catch (caught) {
      applyServerErrors(caught, setError, FIELDS);
    }
  });

  return (
    <FormDialog
      open
      title={t("edit")}
      dirty={formState.isDirty}
      saving={update.isPending}
      onSubmit={submit}
      onClose={onClose}
      error={formErrorText(t, update.error, FIELDS)}
    >
      <ActivityFields
        control={control}
        register={register}
        errors={formState.errors}
        withDone
        followUp={watch("follow_up_date")}
      />
    </FormDialog>
  );
}
