import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { AppShell, MENU_STORAGE_KEY } from "./AppShell";

const counts = { organizations: 31, contacts: 148, deals: 89, open_deals: 44 };

function renderShell() {
  mockApi({ "GET /api/counts": counts });
  return render(<AppShell />);
}

describe("SideMenu", () => {
  it("shows the two groups and the counts", async () => {
    renderShell();
    const nav = screen.getByRole("navigation", { name: "Main menu" });
    const sales = within(nav).getByRole("list", { name: "Sales" });
    const records = within(nav).getByRole("list", { name: "Records" });
    expect(
      within(sales)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/", "/pipeline"]);
    expect(
      within(records)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/organizations", "/contacts", "/deals"]);
    expect(await within(nav).findByRole("link", { name: "Pipeline, 44 open deals" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Organizations, 31 records" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Contacts, 148 records" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Deals, 89 records" })).toBeInTheDocument();
    expect(screen.getByText("Sales, kept in order")).toBeInTheDocument();
    expect(screen.getByText("148")).toBeInTheDocument();
  });

  it("marks the current section", async () => {
    mockApi({ "GET /api/counts": counts });
    render(<AppShell />, { route: "/contacts" });
    const link = await screen.findByRole("link", { name: /^Contacts/ });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  it("shrunk, hides the tagline, the group names and the counts, but keeps every name", async () => {
    const { user } = renderShell();
    await screen.findByText("148");
    await user.click(screen.getByRole("button", { name: "Shrink the menu" }));

    expect(screen.queryByText("Sales, kept in order")).not.toBeInTheDocument();
    expect(screen.queryByText("Sales")).not.toBeInTheDocument();
    expect(screen.queryByText("Records")).not.toBeInTheDocument();
    expect(screen.queryByText("148")).not.toBeInTheDocument();
    for (const name of ["Dashboard", "Pipeline", "Organizations", "Contacts", "Deals"]) {
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Expand the menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("ends with the language switcher, the dark mode switch and the shrink button, in that order", () => {
    renderShell();
    const language = screen.getByRole("radiogroup", { name: "Language" });
    const theme = screen.getByRole("button", { name: "Dark mode" });
    const shrink = screen.getByRole("button", { name: "Shrink the menu" });
    expect(language.compareDocumentPosition(theme) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(theme.compareDocumentPosition(shrink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The three share the menu's foot, below the sections.
    const nav = screen.getByRole("navigation", { name: "Main menu" });
    expect(nav.compareDocumentPosition(language) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(language.parentElement?.parentElement).toBe(theme.parentElement);
    expect(shrink.parentElement).toBe(theme.parentElement);
  });

  it("keeps the dark mode switch when shrunk", async () => {
    const { user } = renderShell();
    await user.click(screen.getByRole("button", { name: "Shrink the menu" }));
    const theme = screen.getByRole("button", { name: "Dark mode" });
    await user.click(theme);
    expect(theme).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("keeps the choice", async () => {
    const first = renderShell();
    await first.user.click(screen.getByRole("button", { name: "Shrink the menu" }));
    expect(localStorage.getItem(MENU_STORAGE_KEY)).toBe("shrunk");
    first.unmount();

    const second = renderShell();
    expect(screen.getByRole("button", { name: "Expand the menu" })).toBeInTheDocument();
    await second.user.click(screen.getByRole("button", { name: "Expand the menu" }));
    expect(localStorage.getItem(MENU_STORAGE_KEY)).toBe("full");
    expect(screen.getByText("Sales, kept in order")).toBeInTheDocument();
  });
});
