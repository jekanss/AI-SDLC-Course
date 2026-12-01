import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Schemas } from "@/shared/api/client";
import { i18n } from "@/shared/i18n";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { DealPage } from "./DealPage";

const TODAY = "2026-11-26";

type Deal = Schemas["DealDetail"];

const q3: Deal = {
  id: 12,
  name: "Q3 Renewal",
  organization: { id: 1, name: "Northwind Labs" },
  contact: { id: 7, name: "Ana Ruiz" },
  stage: "negotiation",
  value: 48000,
  probability: 75,
  expected_revenue: 36000,
  close_date: "2026-11-20",
  late: true,
  position: 0,
  counts: { activities: 5 },
  created_at: "2026-11-03T12:00:00Z",
  created_by: { id: "u-ana", name: "Ana Ruiz" },
  updated_at: "2026-11-20T15:00:00Z",
  updated_by: { id: "u-sam", name: "Sam Taylor" },
  today: TODAY,
};

function setup(deal: Deal = q3, route = `/deals/${deal.id}`) {
  const api = mockApi({
    "GET /api/deals/:id": (call: ApiCall) =>
      Number(call.params.id) === deal.id ? deal : { status: 404, body: { error: { code: "not_found" } } },
    "GET /api/deals/:id/timeline": { today: TODAY, entries: [] },
    "DELETE /api/deals/:id": { status: 204 },
    "GET /api/organizations/options": [],
    "GET /api/contacts/options": [],
  });
  return { api, ...render(<DealPage />, { route, path: "/deals/:id" }) };
}

describe("DealPage", () => {
  it("shows the deal's figures and details", async () => {
    setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Q3 Renewal" })).toBeInTheDocument();
    expect(screen.getByText("$48,000")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("$36,000")).toBeInTheDocument();
    expect(screen.getByText("Nov 20, 2026")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Northwind Labs" })).toHaveAttribute("href", "/organizations/1");
    expect(screen.getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/7");
    expect(document.title).toContain("Q3 Renewal");
  });

  it("says who added the deal and when", async () => {
    setup();
    const header = await screen.findByRole("banner");
    expect(header).toHaveTextContent("Northwind Labs · Added by Ana Ruiz on Nov 3, 2026");
    expect(within(header).getByText("Ana Ruiz")).toHaveAttribute("translate", "no");
    expect(screen.queryByText(/Sam Taylor/)).not.toBeInTheDocument();
  });

  it("says who added the deal in Spanish", async () => {
    await i18n.changeLanguage("es");
    setup();
    expect(await screen.findByRole("banner")).toHaveTextContent("Northwind Labs · Agregado por Ana Ruiz el 3 nov 2026");
  });

  it("says when the deal has no organization or main contact", async () => {
    setup({ ...q3, organization: null, contact: null, late: false });
    expect(await screen.findByRole("banner")).toHaveTextContent("No organization · Added by Ana Ruiz");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
  });

  it("shows Page not found for a deal that doesn't exist", async () => {
    setup(q3, "/deals/99");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("shows Page not found for an id that isn't a whole number", async () => {
    setup(q3, "/deals/1.5");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("deletes the deal after asking, then goes back to the deals", async () => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal" });
    await vi.waitFor(() => expect(dialog).toHaveTextContent("Its 5 activities will be deleted."));

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(currentLocation().pathname).toBe("/deals"));
    expect(api.callsTo("DELETE /api/deals/:id")).toHaveLength(1);
    expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  });

  it("says why when the deal couldn't be deleted, and stays on the page", async () => {
    const { user, api } = setup();
    api.on("DELETE /api/deals/:id", { status: 500, body: { error: { code: "server_error" } } });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal" });
    await vi.waitFor(() => expect(within(dialog).getByRole("button", { name: "Delete" })).toBeEnabled());
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Something went wrong on the server. Try again.")).toBeInTheDocument();
    expect(api.callsTo("DELETE /api/deals/:id")).toHaveLength(1);
    expect(currentLocation().pathname).toBe("/deals/12");
  });

  it("opens the edit form with the deal filled in", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    await vi.waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("Q3 Renewal"));
  });
});
