import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ContactsPage } from "@/features/crm/contacts";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { SEARCH_DELAY_MS } from "./SearchBox";

const STATUSES = ["lead", "qualified", "customer"] as const;
const counts = { organizations: 31, contacts: 148, deals: 89, open_deals: 44 };
const statusCounts = { all: 148, lead: 74, qualified: 38, customer: 36 };
const FEW = 3;

function contact(id: number) {
  return {
    id,
    name: id === 1 ? "Ana Ruiz" : `Contact ${id}`,
    job_title: "Buyer",
    organization: { id: 1, name: "Northwind Labs" },
    email: `c${id}@example.com`,
    phone: null,
    status: STATUSES[id % 3],
  };
}

/**
 * The API's answer for one page of `pageSize` (25, as the API sends), out of
 * `total` contacts, keeping those whose name holds `q`. Each row drawn costs
 * time, so tests that aren't about the rows use a few contacts or a small page.
 */
function page(call: ApiCall, total: number, pageSize: number) {
  const number = Number(call.query.get("page") ?? "1");
  const q = (call.query.get("q") ?? "").toLowerCase();
  const matching = Array.from({ length: total }, (_, index) => contact(index + 1)).filter((row) =>
    row.name.toLowerCase().includes(q),
  );
  return {
    total: matching.length,
    page: number,
    page_size: pageSize,
    items: matching.slice((number - 1) * pageSize, number * pageSize),
    status_counts: total ? statusCounts : { all: 0, lead: 0, qualified: 0, customer: 0 },
  };
}

function renderContacts(route = "/contacts", total = 148, pageSize = 25) {
  const api = mockApi({
    "GET /api/counts": counts,
    "GET /api/contacts": (call: ApiCall) => page(call, total, pageSize),
  });
  return { api, ...render(<ContactsPage />, { route }) };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("DataTable, through the Contacts page", () => {
  describe("on the first page", () => {
    // Drawing 25 rows is this test's setup, and the slowest part of the file,
    // so it's done before the test's second starts. It also warms up the
    // table for the tests after it.
    beforeAll(async () => {
      renderContacts();
      await screen.findByRole("table", { name: "Contacts" });
    });

    it("shows the first page and its range", () => {
      const table = screen.getByRole("table", { name: "Contacts" });
      // A heading row and 25 rows.
      expect(within(table).getAllByRole("row")).toHaveLength(26);
      expect(within(table).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/1");
      expect(screen.getByText("1–25 of 148")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    });
  });

  it("turns to the next page with Next", async () => {
    // Pages of 3, as the API could send, so the two pages draw quickly.
    const { user } = renderContacts("/contacts", 7, 3);
    expect(await screen.findByText("1–3 of 7")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("4–6 of 7")).toBeInTheDocument();
    expect(currentLocation().params.get("page")).toBe("2");
  });

  it("sorts by a heading, and reverses on a second click", async () => {
    const { api, user } = renderContacts("/contacts", FEW);
    const table = await screen.findByRole("table", { name: "Contacts" });
    expect(within(table).getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "ascending");

    await user.click(within(table).getByRole("button", { name: /Job title/ }));
    expect(currentLocation().params.get("sort")).toBe("job_title");
    expect(within(table).getByRole("columnheader", { name: /Job title/ })).toHaveAttribute("aria-sort", "ascending");
    expect(within(table).getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "none");

    await user.click(within(table).getByRole("button", { name: /Job title/ }));
    expect(currentLocation().params.get("dir")).toBe("desc");
    expect(within(table).getByRole("columnheader", { name: /Job title/ })).toHaveAttribute("aria-sort", "descending");
    const last = api.callsTo("GET /api/contacts").at(-1)!;
    expect(last.query.get("sort")).toBe("job_title");
    expect(last.query.get("dir")).toBe("desc");
  });

  it("searches once, 250 ms after typing stops, from page 1", async () => {
    // 51 contacts, so page 3 holds one, and the search finds only Ana Ruiz: few rows to draw.
    const { api } = renderContacts("/contacts?page=3", 51);
    await screen.findByText("51–51 of 51");
    const before = api.callsTo("GET /api/contacts").length;
    const box = screen.getByRole("searchbox", { name: "Search contacts" });

    // Only the search box's timer is faked, so the queries still settle on their own.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    for (const text of ["a", "an", "ana"]) {
      fireEvent.change(box, { target: { value: text } });
      act(() => {
        vi.advanceTimersByTime(100);
      });
    }
    act(() => {
      vi.advanceTimersByTime(SEARCH_DELAY_MS - 101);
    });
    expect(api.callsTo("GET /api/contacts")).toHaveLength(before);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    vi.useRealTimers();
    await screen.findByText("1–1 of 1");
    const searches = api.callsTo("GET /api/contacts").slice(before);
    expect(searches).toHaveLength(1);
    expect(searches[0].query.get("q")).toBe("ana");
    expect(searches[0].query.get("page")).toBe("1");
    expect(currentLocation().params.get("q")).toBe("ana");
    expect(currentLocation().params.get("page")).toBeNull();
  });

  it("filters by status, with each status's count", async () => {
    const { api, user } = renderContacts("/contacts", FEW);
    const all = await screen.findByRole("radio", { name: "All, 148" });
    const filter = screen.getByRole("radiogroup", { name: "Status" });
    expect(all).toHaveAttribute("aria-checked", "true");
    expect(within(filter).getByRole("radio", { name: "Lead, 74" })).toBeInTheDocument();
    expect(within(filter).getByRole("radio", { name: "Qualified, 38" })).toBeInTheDocument();
    expect(within(filter).getByRole("radio", { name: "Customer, 36" })).toBeInTheDocument();

    await user.click(within(filter).getByRole("radio", { name: "Qualified, 38" }));
    expect(currentLocation().params.get("status")).toBe("qualified");
    expect(api.callsTo("GET /api/contacts").at(-1)!.query.get("status")).toBe("qualified");
  });

  it("says when there are no contacts yet, with a New contact button", async () => {
    renderContacts("/contacts", 0);
    expect(await screen.findByText("No contacts yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New contact" })).toHaveLength(2);
  });

  it("says when nothing matches, with a Clear search button", async () => {
    const { user } = renderContacts("/contacts?q=zzz", 0);
    const title = await screen.findByText("Nothing matches “zzz”");
    await user.click(within(title.parentElement!).getByRole("button", { name: "Clear search" }));
    expect(currentLocation().params.get("q")).toBeNull();
  });

  it("names each row's Edit and Delete buttons after the record", async () => {
    renderContacts("/contacts", FEW);
    expect(await screen.findByRole("button", { name: "Edit Ana Ruiz" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Ana Ruiz" })).toBeInTheDocument();
  });
});
