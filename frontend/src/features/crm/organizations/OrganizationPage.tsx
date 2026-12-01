import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { isApiError } from "@/shared/api/client";
import { usePageReady } from "@/shared/lib/pageReady";
import { isWebAddress } from "@/shared/lib/urls";
import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { Button } from "@/shared/ui/Button";
import { NotFound } from "@/shared/ui/NotFound";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Panel } from "@/shared/ui/Panel";
import {
  AddedBy,
  ConfirmDelete,
  Data,
  DealsTable,
  Details,
  miniTableStyles,
  parseId,
  RecordLink,
  StatusBadge,
  type DeleteRequest,
} from "@/features/crm/common";
import { ContactFormDialog } from "@/features/crm/contacts";
import { DealFormDialog } from "@/features/crm/deals";
import { OrganizationFormDialog } from "./OrganizationForm";
import { useOrganization, type OrganizationDetail } from "./queries";
import styles from "./OrganizationPage.module.css";

export function OrganizationPage() {
  const { t } = useTranslation("organizations");
  const navigate = useNavigate();
  const id = parseId(useParams().id);
  const query = useOrganization(id);
  const organization = query.data;
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<"contact" | "deal" | null>(null);
  const [deleting, setDeleting] = useState<DeleteRequest | null>(null);
  useDocumentTitle(id === null ? null : (organization?.name ?? (query.isError ? null : t("one"))));
  usePageReady(query.isSuccess);

  if (id === null || (isApiError(query.error) && query.error.status === 404)) return <NotFound />;
  if (!organization) {
    return (
      <p role="status" className={styles.loading}>
        {t("common:loading")}
      </p>
    );
  }

  const link = { id: organization.id, name: organization.name };

  return (
    <>
      <PageHeader
        title={<span translate="no">{organization.name}</span>}
        context={
          <>
            {organization.industry ? <span translate="no">{organization.industry}</span> : t("noIndustry")}
            {" · "}
            <AddedBy record={organization} />
          </>
        }
        actions={
          <>
            <Button icon={<Pencil />} onClick={() => setEditing(true)}>
              {t("common:actions.edit")}
            </Button>
            <Button
              icon={<Trash2 />}
              onClick={() => setDeleting({ kind: "organization", id: organization.id, name: organization.name })}
            >
              {t("common:actions.delete")}
            </Button>
          </>
        }
      />

      <OrganizationDetails organization={organization} />

      <div className={styles.columns}>
        <Panel
          title={t("contacts")}
          titleId="organization-contacts"
          subtitle={t("contactCount", { count: organization.counts.contacts })}
          actions={
            <Button size="small" icon={<Plus />} onClick={() => setAdding("contact")}>
              {t("newContact")}
            </Button>
          }
        >
          <OrganizationContacts contacts={organization.contacts} />
        </Panel>

        <Panel
          title={t("deals")}
          titleId="organization-deals"
          subtitle={t("dealCount", { count: organization.counts.deals })}
          actions={
            <Button size="small" icon={<Plus />} onClick={() => setAdding("deal")}>
              {t("newDeal")}
            </Button>
          }
        >
          {organization.deals.length === 0 ? (
            <p className={styles.empty}>{t("noDeals")}</p>
          ) : (
            <DealsTable deals={organization.deals} caption={t("deals")} />
          )}
        </Panel>
      </div>

      {editing ? <OrganizationFormDialog id={organization.id} onClose={() => setEditing(false)} /> : null}
      {adding === "contact" ? (
        <ContactFormDialog defaults={{ organization: link }} onClose={() => setAdding(null)} />
      ) : null}
      {adding === "deal" ? <DealFormDialog defaults={{ organization: link }} onClose={() => setAdding(null)} /> : null}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate("/organizations")} />
    </>
  );
}

/** The organization's details panel: the website becomes a link when it is a web address. */
function OrganizationDetails({ organization }: { organization: OrganizationDetail }) {
  const { t } = useTranslation("organizations");
  return (
    <Panel title={t("details")} titleId="organization-details" className={styles.details}>
      <Details
        items={[
          { label: t("fields.industry"), value: <Data>{organization.industry}</Data> },
          {
            label: t("fields.website"),
            // Only http and https become a link (the API refuses any other scheme too).
            value:
              organization.website && isWebAddress(organization.website) ? (
                <a href={organization.website} target="_blank" rel="noopener noreferrer" className={styles.website}>
                  <span translate="no">{organization.website}</span>
                  <ExternalLink aria-hidden="true" />
                  <span className="visually-hidden">{t("opensInNewTab")}</span>
                </a>
              ) : (
                <Data>{organization.website}</Data>
              ),
          },
          { label: t("fields.notes"), value: <Data>{organization.notes}</Data>, wide: true },
        ]}
      />
    </Panel>
  );
}

/** The organization's contacts, as a small table, or a line saying there are none. */
function OrganizationContacts({ contacts }: { contacts: OrganizationDetail["contacts"] }) {
  const { t } = useTranslation("organizations");
  if (contacts.length === 0) return <p className={styles.empty}>{t("noContacts")}</p>;
  return (
    <table className={miniTableStyles.table}>
      <caption className="visually-hidden">{t("contacts")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("columns.name")}</th>
          <th scope="col">{t("contactColumns.jobTitle")}</th>
          <th scope="col">{t("contactColumns.status")}</th>
        </tr>
      </thead>
      <tbody>
        {contacts.map((contact) => (
          <tr key={contact.id}>
            <td>
              <RecordLink kind="contact" id={contact.id}>
                {contact.name}
              </RecordLink>
            </td>
            <td>
              <Data>{contact.job_title}</Data>
            </td>
            <td>
              <StatusBadge status={contact.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
