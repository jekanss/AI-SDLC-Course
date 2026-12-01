import { Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { isApiError } from "@/shared/api/client";
import { usePageReady } from "@/shared/lib/pageReady";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { Button } from "@/shared/ui/Button";
import { NotFound } from "@/shared/ui/NotFound";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Panel } from "@/shared/ui/Panel";
import { TimelinePanel, useTimeline } from "@/features/crm/activities";
import {
  AddedBy,
  ConfirmDelete,
  Data,
  DealsTable,
  Details,
  parseId,
  RefLink,
  StatusBadge,
  type DeleteRequest,
} from "@/features/crm/common";
import { DealFormDialog } from "@/features/crm/deals";
import { ContactFormDialog } from "./ContactForm";
import { useContact, type ContactDetail } from "./queries";
import styles from "./ContactPage.module.css";

export function ContactPage() {
  const { t } = useTranslation("contacts");
  const navigate = useNavigate();
  const id = parseId(useParams().id);
  const query = useContact(id);
  const contact = query.data;
  const timeline = useTimeline({ kind: "contact", id: id ?? 0 }, id !== null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<DeleteRequest | null>(null);
  useDocumentTitle(id === null ? null : (contact?.name ?? (query.isError ? null : t("one"))));
  usePageReady(query.isSuccess && timeline.isSuccess);

  if (id === null || (isApiError(query.error) && query.error.status === 404)) return <NotFound />;
  if (!contact) {
    return (
      <p role="status" className={styles.loading}>
        {t("common:loading")}
      </p>
    );
  }

  const context = [contact.job_title, contact.organization?.name].filter(Boolean);

  return (
    <>
      <PageHeader
        title={<span translate="no">{contact.name}</span>}
        beside={<StatusBadge status={contact.status} />}
        context={
          <>
            {context.length > 0 ? <span translate="no">{context.join(" · ")}</span> : t("noOrganization")}
            {" · "}
            <AddedBy record={contact} />
          </>
        }
        actions={
          <>
            <Button icon={<Pencil />} onClick={() => setEditing(true)}>
              {t("common:actions.edit")}
            </Button>
            <Button
              icon={<Trash2 />}
              onClick={() => setDeleting({ kind: "contact", id: contact.id, name: contact.name })}
            >
              {t("common:actions.delete")}
            </Button>
          </>
        }
      />

      <div className={styles.columns}>
        <ContactDetails contact={contact} />

        <Panel
          title={t("deals")}
          titleId="contact-deals"
          subtitle={t("dealCount", { count: contact.counts.deals })}
          actions={
            <Button size="small" icon={<Plus />} onClick={() => setAdding(true)}>
              {t("newDeal")}
            </Button>
          }
        >
          <ContactDeals deals={contact.deals} />
        </Panel>
      </div>

      <TimelinePanel owner={{ kind: "contact", id: contact.id }} />

      {editing ? <ContactFormDialog id={contact.id} onClose={() => setEditing(false)} /> : null}
      {adding ? (
        <DealFormDialog
          defaults={{
            contact: { id: contact.id, name: contact.name, organization: contact.organization },
            organization: contact.organization,
          }}
          onClose={() => setAdding(false)}
        />
      ) : null}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate("/contacts")} />
    </>
  );
}

/** The contact's details panel: email and phone become links when there is one. */
function ContactDetails({ contact }: { contact: ContactDetail }) {
  const { t } = useTranslation("contacts");
  return (
    <Panel title={t("details")} titleId="contact-details">
      <Details
        items={[
          {
            label: t("fields.email"),
            value: contact.email ? (
              <a href={`mailto:${contact.email}`} className={styles.link}>
                <Mail aria-hidden="true" />
                <span translate="no">{contact.email}</span>
              </a>
            ) : (
              <Data>{null}</Data>
            ),
          },
          {
            label: t("fields.phone"),
            value: contact.phone ? (
              <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className={styles.link}>
                <Phone aria-hidden="true" />
                <span translate="no">{contact.phone}</span>
              </a>
            ) : (
              <Data>{null}</Data>
            ),
          },
          { label: t("fields.jobTitle"), value: <Data>{contact.job_title}</Data> },
          { label: t("fields.organization"), value: <RefLink kind="organization" value={contact.organization} /> },
          { label: t("fields.status"), value: <StatusBadge status={contact.status} /> },
        ]}
      />
    </Panel>
  );
}

/** The contact's deals, as a small table, or a line saying there are none. */
function ContactDeals({ deals }: { deals: ContactDetail["deals"] }) {
  const { t } = useTranslation("contacts");
  if (deals.length === 0) return <p className={styles.empty}>{t("noDeals")}</p>;
  return <DealsTable deals={deals} caption={t("deals")} />;
}
