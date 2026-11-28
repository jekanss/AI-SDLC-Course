import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { OrganizationsPage } from "./OrganizationsPage";

const counts = { organizations: 2, contacts: 3, deals: 4, open_deals: 2 };
const northwind = {
  id: 1,
  name: "Northwind Labs",
  industry: "Software",
  website: "https://northwind.example",
  contacts: 1200,
  deals: 3,
};
const acme = { id: 2, name: "Acme Corp", industry: null, website: null, contacts: 0, deals: 0 };

function setup(items = [northwind, acme], route = "/organizations") {
  const api = mockApi({
    "GET /api/counts": counts,
    "GET /api/organizations": (call: ApiCall) => {
      const q = (call.query.get("q") ?? "").toLowerCase();
      const found = items.filter((item) => item.name.toLowerCase().includes(q));
      return { items: found, total: found.length, page: 1, page_size: 25 };
    },
    "GET /api/organizations/industries": [],
    "GET /api/organizations/:id": {
      ...northwind,
      notes: null,
      counts: { contacts: 1, deals: 3 },
      contacts: [],
      deals: [],
      created_at: "2026-09-01T15:00:00Z",
      updated_at: "2026-11-20T15:00:00Z",
      today: "2026-11-26",
    },
    "DELETE /api/organizations/:id": { status: 204 },
  });
  return { api, ...render(<OrganizationsPage />, { route }) };
}

describe("OrganizationsPage", () => {
  it("lists the organizations with their counts", async () => {
    setup();
    const table = await screen.findByRole("table", { name: "Organizations" });
    expect(within(table).getByRole("link", { name: "Northwind Labs" })).toHaveAttribute("href", "/organizations/1");
    expect(table).toHaveTextContent("Software");
    expect(table).toHaveTextContent("1,200");
    expect(await screen.findByText("2 organizations")).toBeInTheDocument();
  });

  it("opens an organization's page when its row is clicked", async () => {
    const { user } = setup();
    const table = await screen.findByRole("table", { name: "Organizations" });
    await user.click(within(table).getByText("Software"));
    expect(currentLocation().pathname).toBe("/organizations/1");
  });

  it("shows the empty state with a New organization button when there are none", async () => {
    const { user } = setup([]);
    expect(await screen.findByText("No organizations yet")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "New organization" });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]);
    expect(await screen.findByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  });

  it("says nothing matches a search, and clears it", async () => {
    const { user } = setup();
    await user.type(await screen.findByRole("searchbox", { name: "Search organizations" }), "zzz{Enter}");
    expect(await screen.findByText("Nothing matches “zzz”")).toBeInTheDocument();
    expect(currentLocation().params.get("q")).toBe("zzz");

    // The empty state's button, beside the search box's own.
    const [, clear] = screen.getAllByRole("button", { name: "Clear search" });
    await user.click(clear);
    expect(await screen.findByRole("table", { name: "Organizations" })).toBeInTheDocument();
    expect(currentLocation().params.get("q")).toBeNull();
  });

  it("opens the edit form from a row", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "Edit Northwind Labs" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    await vi.waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("Northwind Labs"));
  });

  it("deletes an organization from its row after asking", async () => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: "Delete Northwind Labs" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete organization" });
    await vi.waitFor(() => expect(dialog).toHaveTextContent("Its 1 contact and 3 deals will be kept"));
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
    expect(api.callsTo("DELETE /api/organizations/:id")[0].params.id).toBe("1");
    expect(currentLocation().pathname).toBe("/organizations");
  });
});
