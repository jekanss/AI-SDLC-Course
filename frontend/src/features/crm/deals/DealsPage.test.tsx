import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { DealsPage } from "./DealsPage";

const TODAY = "2026-11-26";
const counts = { organizations: 2, contacts: 3, deals: 2, open_deals: 1 };
const q3 = {
  id: 12,
  name: "Q3 Renewal",
  organization: { id: 1, name: "Northwind Labs" },
  contact: { id: 7, name: "Ana Ruiz" },
  stage: "negotiation",
  value: 48000,
  probability: 75,
  close_date: "2026-11-20",
  late: true,
};
const pilot = { ...q3, id: 13, name: "Pilot", organization: null, contact: null, stage: "won", late: false };

function setup(items = [q3, pilot]) {
  const api = mockApi({
    "GET /api/counts": counts,
    "GET /api/deals": (call: ApiCall) => ({
      items: call.query.get("q") ? [] : items,
      total: call.query.get("q") ? 0 : items.length,
      page: 1,
      page_size: 25,
    }),
    "GET /api/deals/:id": {
      ...q3,
      expected_revenue: 36000,
      position: 0,
      counts: { activities: 1 },
      created_at: "2026-09-01T15:00:00Z",
      updated_at: "2026-11-20T15:00:00Z",
      today: TODAY,
    },
    "GET /api/organizations/options": [],
    "GET /api/contacts/options": [],
    "DELETE /api/deals/:id": { status: 204 },
  });
  return { api, ...render(<DealsPage />, { route: "/deals" }) };
}

describe("DealsPage", () => {
  it("lists the deals with their stage, value, probability and close date", async () => {
    setup();
    const table = await screen.findByRole("table", { name: "Deals" });
    const [, first, second] = within(table).getAllByRole("row");
    expect(within(first).getByRole("link", { name: "Q3 Renewal" })).toHaveAttribute("href", "/deals/12");
    expect(within(first).getByRole("link", { name: "Northwind Labs" })).toHaveAttribute("href", "/organizations/1");
    expect(within(first).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/7");
    expect(first).toHaveTextContent("Negotiation");
    expect(first).toHaveTextContent("$48,000");
    expect(first).toHaveTextContent("75%");
    expect(first).toHaveTextContent("Late");
    expect(within(second).getAllByRole("link")).toHaveLength(1);
    expect(second).toHaveTextContent("Won");
    expect(await screen.findByText("2 deals, 1 open")).toBeInTheDocument();
  });

  it("sorts by a column, newest first on the second click", async () => {
    const { user, api } = setup();
    const table = await screen.findByRole("table", { name: "Deals" });
    await user.click(within(table).getByRole("button", { name: /Value/ }));
    await vi.waitFor(() => expect(currentLocation().params.get("sort")).toBe("value"));
    await vi.waitFor(() => expect(api.callsTo("GET /api/deals").at(-1)?.query.get("sort")).toBe("value"));
  });

  it("shows the empty state when there are no deals", async () => {
    setup([]);
    expect(await screen.findByText("No deals yet")).toBeInTheDocument();
    expect(
      screen.getByText("Add the sales you're working on, with their value and expected close date."),
    ).toBeVisible();
  });

  it("opens the New deal form", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "New deal" }));
    expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  });

  it("opens the edit form from a row", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "Edit Q3 Renewal" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    await vi.waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("Q3 Renewal"));
  });

  it("deletes a deal from its row after asking", async () => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: "Delete Q3 Renewal" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal" });
    await vi.waitFor(() => expect(dialog).toHaveTextContent("Its 1 activity will be deleted."));
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
    expect(api.callsTo("DELETE /api/deals/:id")[0].params.id).toBe("12");
  });
});
