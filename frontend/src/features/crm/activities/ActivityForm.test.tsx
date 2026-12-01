import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { TimelinePanel } from "./Timeline";

const TODAY = "2026-11-26";
const q3 = { id: 12, name: "Q3 Renewal" };

function entry(id: number, body: Record<string, unknown>) {
  return {
    kind: "activity",
    id,
    type: body.type,
    description: body.description,
    date: body.occurred_on,
    occurred_on: body.occurred_on,
    follow_up_date: body.follow_up_date ?? null,
    done: body.done ?? false,
    created_at: "2026-11-26T15:00:00Z",
    created_by: { id: "u-ana", name: "Ana Ruiz" },
    contact: null,
    deal: q3,
  };
}

function setup() {
  const entries: unknown[] = [
    entry(1, { type: "call", description: "Called about the renewal.", occurred_on: "2026-11-20" }),
  ];
  const api = mockApi({
    "GET /api/deals/:id/timeline": () => ({ today: TODAY, entries }),
    "POST /api/activities": (call: ApiCall) => {
      entries.unshift(entry(2, call.body as Record<string, unknown>));
      return { status: 201, body: { ...(entries[0] as object), updated_at: "2026-11-26T15:00:00Z" } };
    },
  });
  return { api, ...render(<TimelinePanel owner={{ kind: "deal", id: 12 }} />) };
}

describe("ActivityForm", () => {
  it("starts with Note chosen and today's date", async () => {
    setup();
    const types = await screen.findByRole("radiogroup", { name: "Activity type" });
    expect(within(types).getByRole("radio", { name: "Note" })).toHaveAttribute("aria-checked", "true");
    expect(within(types).getByRole("radio", { name: "Call" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("textbox", { name: "Date" })).toHaveValue("11/26/2026");
    expect(screen.getByRole("textbox", { name: "Follow-up date" })).toHaveValue("");
  });

  it("logs an activity with no follow-up", async () => {
    const { user, api } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Description" }), "Sent the price list.");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    await vi.waitFor(() => expect(api.callsTo("POST /api/activities")).toHaveLength(1));
    expect(api.callsTo("POST /api/activities")[0].body).toEqual({
      type: "note",
      description: "Sent the price list.",
      occurred_on: TODAY,
      follow_up_date: null,
      done: false,
      contact_id: null,
      deal_id: 12,
    });
  });

  it("asks for a description", async () => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveAccessibleDescription("This is required.");
    expect(api.callsTo("POST /api/activities")).toHaveLength(0);
  });

  it("sends the activity, clears the form, and puts the entry at the top", async () => {
    const { user, api } = setup();
    const types = await screen.findByRole("radiogroup", { name: "Activity type" });
    await user.click(within(types).getByRole("radio", { name: "Call" }));
    await user.type(screen.getByRole("textbox", { name: "Description" }), "Agreed the scope.");
    await user.type(screen.getByRole("textbox", { name: "Follow-up date" }), "12/01/2026");
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    await vi.waitFor(() => expect(api.callsTo("POST /api/activities")).toHaveLength(1));
    expect(api.callsTo("POST /api/activities")[0].body).toEqual({
      type: "call",
      description: "Agreed the scope.",
      occurred_on: TODAY,
      follow_up_date: "2026-12-01",
      done: false,
      contact_id: null,
      deal_id: 12,
    });
    expect(await screen.findByText("Activity logged")).toBeInTheDocument();

    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Follow-up date" })).toHaveValue("");
    expect(within(types).getByRole("radio", { name: "Note" })).toHaveAttribute("aria-checked", "true");

    const list = await screen.findByRole("list", { name: "Timeline" });
    await vi.waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(2));
    expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("Agreed the scope.");
  });
});
