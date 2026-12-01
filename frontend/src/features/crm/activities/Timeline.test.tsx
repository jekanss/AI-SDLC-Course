import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { TimelineEntries, TimelinePanel } from "./Timeline";
import type { TimelineEntry } from "./queries";

const TODAY = "2026-11-26";
const q3 = { id: 12, name: "Q3 Renewal" };
const ana = { id: 7, name: "Ana Ruiz" };

const call = {
  kind: "activity",
  id: 1,
  type: "call",
  description: "Called about the renewal.",
  date: "2026-11-24",
  occurred_on: "2026-11-24",
  follow_up_date: "2026-12-01",
  done: false,
  created_at: "2026-11-24T15:00:00Z",
  created_by: { id: "u-ana", name: "Ana Ruiz" },
  contact: null,
  deal: q3,
};
const note = {
  ...call,
  id: 2,
  type: "note",
  description: "Lunch with Ana.",
  date: "2026-11-10",
  occurred_on: "2026-11-10",
  follow_up_date: null,
  created_by: { id: "sample-data", name: "Sample data" },
  contact: ana,
  deal: null,
};
const moved = {
  kind: "stage_change",
  id: 3,
  date: "2026-11-05",
  changed_at: "2026-11-05T15:00:00Z",
  from_stage: "proposal",
  to_stage: "negotiation",
  deal: q3,
};

function setup(kind: "contact" | "deal" = "contact") {
  // The API's copy of the call, which a save changes.
  const saved = { ...call };
  const api = mockApi({
    "GET /api/contacts/:id/timeline": () => ({ today: TODAY, entries: [saved, note, moved] }),
    "GET /api/deals/:id/timeline": () => ({ today: TODAY, entries: [{ ...saved, contact: null }, moved] }),
    "PATCH /api/activities/:id": (request: ApiCall) => {
      Object.assign(saved, request.body);
      return { ...saved, updated_at: "" };
    },
    "DELETE /api/activities/:id": { status: 204 },
  });
  return { api, ...render(<TimelinePanel owner={{ kind, id: kind === "contact" ? 7 : 12 }} />) };
}

const items = async () => within(await screen.findByRole("list", { name: "Timeline" })).getAllByRole("listitem");

describe("Timeline", () => {
  it("shows an activity's follow-up with its Done checkbox", async () => {
    const { user, api } = setup();
    const [first] = await items();
    expect(first).toHaveTextContent("Call");
    expect(first).toHaveTextContent("2 days ago");
    expect(first).toHaveTextContent("Called about the renewal.");
    expect(first).toHaveTextContent("Follow up by Dec 1, 2026");
    const done = within(first).getByRole("checkbox", { name: "Done, follow-up by Dec 1, 2026" });
    expect(done).not.toBeChecked();

    await user.click(done);
    await vi.waitFor(() => expect(api.callsTo("PATCH /api/activities/:id")).toHaveLength(1));
    expect(api.callsTo("PATCH /api/activities/:id")[0].body).toEqual({ done: true });
    await vi.waitFor(() => expect(done).toBeChecked());
  });

  it("names who added each activity before its date", async () => {
    setup();
    const [first, second] = await items();
    expect(first).toHaveTextContent("Ana Ruiz · 2 days ago");
    expect(within(first).getByText("Ana Ruiz")).toHaveAttribute("translate", "no");
    expect(second).toHaveTextContent("Sample data · Nov 10, 2026");
  });

  it("names who added an activity in Spanish, leaving the name as it is", async () => {
    await i18n.changeLanguage("es");
    setup();
    const list = await screen.findByRole("list", { name: "Historial" });
    const [first, second] = within(list).getAllByRole("listitem");
    expect(first).toHaveTextContent("Ana Ruiz · Hace 2 días");
    expect(second).toHaveTextContent("Sample data · 10 nov 2026");
  });

  it("doesn't say who moved a deal", async () => {
    setup("deal");
    const [, change] = await items();
    expect(change).not.toHaveTextContent("Ana Ruiz");
    expect(change).not.toHaveTextContent("Sample data");
  });

  it("has no Done checkbox on an activity without a follow-up date", async () => {
    setup();
    const [, second] = await items();
    expect(second).toHaveTextContent("Lunch with Ana.");
    expect(second).toHaveTextContent("Nov 10, 2026");
    expect(within(second).queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("shows a stage change with both badges", async () => {
    setup("deal");
    const [, change] = await items();
    expect(change).toHaveTextContent("Moved from Proposal to Negotiation");
    expect(within(change).getByText("Proposal")).toHaveAttribute("data-tone", "coral");
    expect(within(change).getByText("Negotiation")).toHaveAttribute("data-tone", "strong");
  });

  it("shows a stage change in Spanish", async () => {
    await i18n.changeLanguage("es");
    setup("deal");
    const list = await screen.findByRole("list", { name: "Historial" });
    const change = within(list).getAllByRole("listitem")[1];
    expect(change).toHaveTextContent("Pasó de Propuesta a Negociación");
  });

  it("names the deal an entry comes from on a contact's timeline", async () => {
    setup("contact");
    const [first, second, third] = await items();
    expect(within(first).getByRole("link", { name: "Q3 Renewal" })).toHaveAttribute("href", "/deals/12");
    expect(within(second).queryByRole("link")).not.toBeInTheDocument();
    expect(within(third).getByRole("link", { name: "Q3 Renewal" })).toBeInTheDocument();
  });

  it("leaves the deal's name out on the deal's own timeline", async () => {
    setup("deal");
    const [first] = await items();
    expect(within(first).queryByRole("link")).not.toBeInTheDocument();
  });

  it("deletes an activity after asking", async () => {
    const { user, api } = setup();
    const [first] = await items();
    await user.click(within(first).getByRole("button", { name: "Delete call, 2 days ago" }));
    const ask = await screen.findByRole("alertdialog", { name: "Delete activity" });
    expect(ask).toHaveTextContent("Delete this call?");
    await user.click(within(ask).getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(api.callsTo("DELETE /api/activities/:id")).toHaveLength(1));
    expect(api.callsTo("DELETE /api/activities/:id")[0].params.id).toBe("1");
    expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
  });

  it("edits an activity in a dialog", async () => {
    const { user, api } = setup();
    const [first] = await items();
    await user.click(within(first).getByRole("button", { name: "Edit call, 2 days ago" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
    const description = within(dialog).getByRole("textbox", { name: "Description" });
    expect(description).toHaveValue("Called about the renewal.");
    expect(within(dialog).getByRole("checkbox", { name: "Follow-up done" })).not.toBeChecked();
    await user.clear(description);
    await user.type(description, "Called Ana about the renewal.");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(api.callsTo("PATCH /api/activities/:id")).toHaveLength(1));
    expect(api.callsTo("PATCH /api/activities/:id")[0].body).toEqual({
      type: "call",
      description: "Called Ana about the renewal.",
      occurred_on: "2026-11-24",
      follow_up_date: "2026-12-01",
      done: false,
    });
    expect(await screen.findByText("Activity saved")).toBeInTheDocument();
  });
});

describe("Recent activity (no owner)", () => {
  function setupRecent() {
    mockApi({});
    return render(
      <>
        <h2 id="recent">Recent activity</h2>
        <TimelineEntries
          entries={[call, note, moved] as TimelineEntry[]}
          today={TODAY}
          owner={null}
          labelledBy="recent"
        />
      </>,
    );
  }
  const recentItems = () => within(screen.getByRole("list", { name: "Recent activity" })).getAllByRole("listitem");

  it("shows the description first, then the type and the record, then the time", () => {
    setupRecent();
    const [first, second] = recentItems();
    expect(first).toHaveTextContent(/^Called about the renewal\.\s*Call\s*Deal:\s*Q3 Renewal\s*Ana Ruiz · 2 days ago$/);
    expect(within(first).getByRole("link", { name: "Q3 Renewal" })).toHaveAttribute("href", "/deals/12");
    expect(within(second).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/7");
    expect(second).toHaveTextContent("Sample data · Nov 10, 2026");
  });

  it("has no edit, delete or Done controls", () => {
    setupRecent();
    for (const item of recentItems()) {
      expect(within(item).queryByRole("button")).not.toBeInTheDocument();
      expect(within(item).queryByRole("checkbox")).not.toBeInTheDocument();
    }
  });

  it("shows a stage change with its deal and time", () => {
    setupRecent();
    const change = recentItems()[2];
    expect(change).toHaveTextContent("Moved from Proposal to Negotiation");
    expect(within(change).getByRole("link", { name: "Q3 Renewal" })).toBeInTheDocument();
    expect(change).toHaveTextContent("Nov 5, 2026");
  });
});
