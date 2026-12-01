import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Schemas } from "@/shared/api/client";
import { i18n } from "@/shared/i18n";
import { mockApi } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { ContactPage } from "./ContactPage";

const TODAY = "2026-11-26";
const northwind = { id: 1, name: "Northwind Labs" };

type Contact = Schemas["ContactDetail"];

const ana: Contact = {
  id: 7,
  name: "Ana Ruiz",
  email: "ana@northwind.example",
  phone: "+1 (555) 010-2030",
  job_title: "Head of Operations",
  organization: northwind,
  status: "customer",
  counts: { deals: 1, activities: 3 },
  deals: [{ id: 12, name: "Q3 Renewal", stage: "negotiation", value: 48000, close_date: "2026-11-20", late: true }],
  created_at: "2026-11-03T12:00:00Z",
  created_by: { id: "u-ana", name: "Ana Ruiz" },
  updated_at: "2026-11-20T15:00:00Z",
  updated_by: { id: "u-sam", name: "Sam Taylor" },
  today: TODAY,
};

const ben: Contact = {
  ...ana,
  id: 8,
  name: "Ben Ito",
  email: null,
  phone: null,
  job_title: null,
  organization: null,
  status: "lead",
  counts: { deals: 0, activities: 0 },
  deals: [],
};

function setup(contact: Contact = ana, route = `/contacts/${contact.id}`) {
  const api = mockApi({
    "GET /api/contacts/options": [],
    "GET /api/contacts/:id": (call: { params: Record<string, string> }) =>
      Number(call.params.id) === contact.id ? contact : { status: 404, body: { error: { code: "not_found" } } },
    "GET /api/contacts/:id/timeline": { today: TODAY, entries: [] },
    "DELETE /api/contacts/:id": { status: 204 },
    "GET /api/organizations/options": [northwind],
  });
  return { api, ...render(<ContactPage />, { route, path: "/contacts/:id" }) };
}

describe("ContactPage", () => {
  it("shows the contact's details, with email and phone links", async () => {
    setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Ana Ruiz" })).toBeInTheDocument();
    expect(screen.getByText("Head of Operations · Northwind Labs")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ana@northwind.example" })).toHaveAttribute(
      "href",
      "mailto:ana@northwind.example",
    );
    expect(screen.getByRole("link", { name: "+1 (555) 010-2030" })).toHaveAttribute("href", "tel:+15550102030");
    expect(screen.getByRole("link", { name: "Northwind Labs" })).toHaveAttribute("href", "/organizations/1");
    expect(document.title).toContain("Ana Ruiz");
  });

  it("says who added the contact and when", async () => {
    setup({ ...ana, created_by: { id: "sample-data", name: "Sample data" } });
    const header = await screen.findByRole("banner");
    expect(header).toHaveTextContent("Head of Operations · Northwind Labs · Added by Sample data on Nov 3, 2026");
    expect(within(header).getByText("Sample data")).toHaveAttribute("translate", "no");
    expect(screen.queryByText(/Sam Taylor/)).not.toBeInTheDocument();
  });

  it("says who added the contact in Spanish", async () => {
    await i18n.changeLanguage("es");
    setup();
    expect(await screen.findByRole("banner")).toHaveTextContent("Agregado por Ana Ruiz el 3 nov 2026");
  });

  it("lists the deals they are the main contact on", async () => {
    setup();
    const table = await screen.findByRole("table", { name: "Deals as main contact" });
    expect(within(table).getByRole("link", { name: "Q3 Renewal" })).toHaveAttribute("href", "/deals/12");
    expect(table).toHaveTextContent("Negotiation");
    expect(table).toHaveTextContent("$48,000");
    expect(table).toHaveTextContent("Late");
    expect(screen.getByText("1 deal")).toBeInTheDocument();
  });

  it("shows dashes and empty states for a contact with nothing filled in", async () => {
    setup(ben);
    expect(await screen.findByRole("heading", { level: 1, name: "Ben Ito" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveTextContent("No organization · Added by Ana Ruiz");
    expect(screen.getByText("Not the main contact on any deal")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /@/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("Lead")).toHaveLength(2);
  });

  it("shows Page not found for an id that isn't a number", async () => {
    setup(ana, "/contacts/abc");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("shows Page not found for a contact that doesn't exist", async () => {
    setup(ana, "/contacts/99");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("deletes the contact after asking, then goes back to the contacts", async () => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete contact" });
    await vi.waitFor(() => expect(dialog).toHaveTextContent("Delete Ana Ruiz?"));
    expect(dialog).toHaveTextContent("This contact's 3 activities will be deleted.");
    expect(dialog).toHaveTextContent("Their 1 deal will be kept, with no main contact.");

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(currentLocation().pathname).toBe("/contacts"));
    expect(api.callsTo("DELETE /api/contacts/:id")).toHaveLength(1);
    expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
  });

  it("keeps the contact when the question is cancelled", async () => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete contact" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(api.callsTo("DELETE /api/contacts/:id")).toHaveLength(0);
  });

  it("opens the edit form with the contact filled in", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
    await vi.waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("Ana Ruiz"));
  });

  it("starts a new deal with this contact and their organization", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "New deal" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByRole("combobox", { name: "Main contact" })).toHaveValue("Ana Ruiz");
    expect(within(dialog).getByRole("combobox", { name: "Organization" })).toHaveValue("Northwind Labs");
  });
});
