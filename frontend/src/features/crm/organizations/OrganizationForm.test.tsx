import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Closable } from "@/shared/test/Closable";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { OrganizationFormDialog } from "./OrganizationForm";

function detail(body: Record<string, unknown>) {
  return {
    id: 31,
    name: body.name,
    website: body.website ?? null,
    industry: body.industry ?? null,
    notes: body.notes ?? null,
    contacts: [],
    deals: [],
    counts: { contacts: 0, deals: 0 },
    created_at: "2026-11-26T15:00:00Z",
    updated_at: "2026-11-26T15:00:00Z",
    today: "2026-11-26",
  };
}

function setup() {
  const api = mockApi({
    "GET /api/organizations/industries": ["Healthcare", "Logistics", "Retail"],
    "POST /api/organizations": (call: ApiCall) => ({ status: 201, body: detail(call.body as Record<string, unknown>) }),
  });
  const onClose = vi.fn();
  return { api, onClose, ...render(<Closable dialog={OrganizationFormDialog} onClose={onClose} />) };
}

async function save(user: ReturnType<typeof setup>["user"], name: string, website: string) {
  await user.type(await screen.findByRole("textbox", { name: "Name" }), name);
  await user.type(screen.getByRole("textbox", { name: "Website" }), website);
  await user.click(screen.getByRole("button", { name: "Save" }));
}

describe("OrganizationForm", () => {
  it("adds https:// to a website that lacks it", async () => {
    const { user, api } = setup();
    await save(user, "Acme Corp", "acme.com");
    await vi.waitFor(() => expect(api.callsTo("POST /api/organizations")).toHaveLength(1));
    expect(api.callsTo("POST /api/organizations")[0].body).toEqual({
      name: "Acme Corp",
      website: "https://acme.com",
      industry: null,
      notes: null,
    });
    expect(await screen.findByText("Organization saved")).toBeInTheDocument();
  });

  it("shows the added https:// when the user leaves the field", async () => {
    const { user } = setup();
    const website = await screen.findByRole("textbox", { name: "Website" });
    await user.type(website, "acme.com");
    await user.tab();
    expect(website).toHaveValue("https://acme.com");
  });

  it("leaves a website that has its https:// alone", async () => {
    const { user, api } = setup();
    await save(user, "Acme Corp", "https://www.acme.com/en");
    await vi.waitFor(() => expect(api.callsTo("POST /api/organizations")).toHaveLength(1));
    expect(api.callsTo("POST /api/organizations")[0].body).toMatchObject({ website: "https://www.acme.com/en" });
  });

  it("refuses a website that isn't http or https", async () => {
    const { user, api } = setup();
    await save(user, "Acme Corp", "javascript://%0aalert(1)");
    expect(await screen.findByRole("textbox", { name: "Website" })).toHaveAccessibleDescription(
      /Enter a web address, such as acme.com or https:\/\/acme.com./,
    );
    expect(api.callsTo("POST /api/organizations")).toHaveLength(0);
  });

  it("suggests the industries already in use", async () => {
    setup();
    const industry = await screen.findByRole("combobox", { name: "Industry" });
    const list = document.getElementById(industry.getAttribute("list")!)!;
    await vi.waitFor(() => expect(list.querySelectorAll("option")).toHaveLength(3));
    expect([...list.querySelectorAll("option")].map((option) => option.value)).toEqual([
      "Healthcare",
      "Logistics",
      "Retail",
    ]);
  });

  it("shows an error for notes over 5,000 characters", async () => {
    const { user, api } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Name" }), "Acme Corp");
    const notes = screen.getByRole("textbox", { name: "Notes" });
    await user.click(notes);
    await user.paste("x".repeat(5001));
    await user.tab();
    expect(notes).toHaveAccessibleDescription("This is too long.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(api.callsTo("POST /api/organizations")).toHaveLength(0);
  });
});
