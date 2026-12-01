import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Schemas } from "@/shared/api/client";
import { i18n } from "@/shared/i18n";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { OrganizationPage } from "./OrganizationPage";

const TODAY = "2026-11-26";

type Organization = Schemas["OrganizationDetail"];

const northwind: Organization = {
  id: 1,
  name: "Northwind Labs",
  industry: "Software",
  website: "https://northwind.example",
  notes: "Renews every autumn.",
  counts: { contacts: 1, deals: 1 },
  contacts: [{ id: 7, name: "Ana Ruiz", job_title: "Head of Operations", status: "customer" }],
  deals: [{ id: 12, name: "Q3 Renewal", stage: "proposal", value: 48000, close_date: "2026-12-10", late: false }],
  created_at: "2026-11-03T12:00:00Z",
  created_by: { id: "u-ana", name: "Ana Ruiz" },
  updated_at: "2026-11-20T15:00:00Z",
  updated_by: { id: "u-sam", name: "Sam Taylor" },
  today: TODAY,
};

const empty: Organization = {
  ...northwind,
  id: 2,
  name: "Acme Corp",
  industry: null,
  website: null,
  notes: null,
  counts: { contacts: 0, deals: 0 },
  contacts: [],
  deals: [],
};

function setup(organization: Organization = northwind, route = `/organizations/${organization.id}`) {
  const api = mockApi({
    "GET /api/organizations/industries": [],
    "GET /api/organizations/options": [{ id: organization.id, name: organization.name }],
    "GET /api/organizations/:id": (call: ApiCall) =>
      Number(call.params.id) === organization.id
        ? organization
        : { status: 404, body: { error: { code: "not_found" } } },
    "DELETE /api/organizations/:id": { status: 204 },
    "GET /api/contacts/options": [],
  });
  return { api, ...render(<OrganizationPage />, { route, path: "/organizations/:id" }) };
}

describe("OrganizationPage", () => {
  it("shows the organization's details, with its website opening in a new tab", async () => {
    setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Northwind Labs" })).toBeInTheDocument();
    const website = screen.getByRole("link", { name: /northwind\.example/ });
    expect(website).toHaveAttribute("href", "https://northwind.example");
    expect(website).toHaveAttribute("target", "_blank");
    expect(website).toHaveTextContent("(opens in a new tab)");
    expect(screen.getByText("Renews every autumn.")).toBeInTheDocument();
    expect(document.title).toContain("Northwind Labs");
  });

  it("lists its contacts and deals", async () => {
    setup();
    const contacts = await screen.findByRole("table", { name: "Contacts" });
    expect(within(contacts).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/7");
    expect(contacts).toHaveTextContent("Head of Operations");
    expect(contacts).toHaveTextContent("Customer");
    const deals = screen.getByRole("table", { name: "Deals" });
    expect(within(deals).getByRole("link", { name: "Q3 Renewal" })).toHaveAttribute("href", "/deals/12");
    expect(screen.getByText("1 contact")).toBeInTheDocument();
    expect(screen.getByText("1 deal")).toBeInTheDocument();
  });

  it("says who added the organization and when, but not who changed it last", async () => {
    setup();
    const header = await screen.findByRole("banner");
    expect(header).toHaveTextContent("Software · Added by Ana Ruiz on Nov 3, 2026");
    expect(within(header).getByText("Ana Ruiz")).toHaveAttribute("translate", "no");
    expect(screen.queryByText(/Sam Taylor/)).not.toBeInTheDocument();
  });

  it("says who added the organization in Spanish", async () => {
    await i18n.changeLanguage("es");
    setup();
    expect(await screen.findByRole("banner")).toHaveTextContent("Software · Agregado por Ana Ruiz el 3 nov 2026");
  });

  it("shows empty states for an organization with nothing linked", async () => {
    setup(empty);
    expect(await screen.findByRole("heading", { level: 1, name: "Acme Corp" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveTextContent("No industry given · Added by Ana Ruiz");
    expect(screen.getByText("No contacts yet")).toBeInTheDocument();
    expect(screen.getByText("No deals yet")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows a website that isn't http or https as text, not a link", async () => {
    setup({ ...northwind, website: "ftp://northwind.example" });
    expect(await screen.findByText("ftp://northwind.example")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /northwind\.example/ })).not.toBeInTheDocument();
  });

  it("shows Page not found for an organization that doesn't exist", async () => {
    setup(northwind, "/organizations/99");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("deletes the organization after asking, then goes back to the organizations", async () => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete organization" });
    await vi.waitFor(() => expect(dialog).toHaveTextContent("Delete Northwind Labs?"));
    expect(dialog).toHaveTextContent("Its 1 contact and 1 deal will be kept, with no organization.");

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(currentLocation().pathname).toBe("/organizations"));
    expect(api.callsTo("DELETE /api/organizations/:id")).toHaveLength(1);
    expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
  });

  it("opens the edit form with the organization filled in", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    await vi.waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("Northwind Labs"));
  });

  it("starts a new contact at this organization", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "New contact" }));
    const dialog = await screen.findByRole("dialog", { name: "New contact" });
    expect(within(dialog).getByRole("combobox", { name: "Organization" })).toHaveValue("Northwind Labs");
  });

  it("starts a new deal at this organization", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "New deal" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByRole("combobox", { name: "Organization" })).toHaveValue("Northwind Labs");
  });
});
