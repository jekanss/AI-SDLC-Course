import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Closable } from "@/shared/test/Closable";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { ContactFormDialog } from "./ContactForm";

function detail(body: Record<string, unknown>) {
  return {
    id: 151,
    name: body.name,
    email: body.email ?? null,
    phone: body.phone ?? null,
    job_title: body.job_title ?? null,
    status: body.status ?? "lead",
    organization: null,
    deals: [],
    counts: { activities: 0, deals: 0 },
    created_at: "2026-11-26T15:00:00Z",
    updated_at: "2026-11-26T15:00:00Z",
    today: "2026-11-26",
  };
}

function setup() {
  const api = mockApi({
    "GET /api/organizations/options": [{ id: 1, name: "Northwind Labs" }],
    "POST /api/contacts": (call: ApiCall) => ({ status: 201, body: detail(call.body as Record<string, unknown>) }),
  });
  const onClose = vi.fn();
  return { api, onClose, ...render(<Closable dialog={ContactFormDialog} onClose={onClose} />) };
}

describe("ContactForm", () => {
  it("starts with the status Lead", async () => {
    setup();
    expect(await screen.findByRole("combobox", { name: "Status" })).toHaveTextContent("Lead");
  });

  it("shows a bad email's error when the user leaves the field", async () => {
    const { user } = setup();
    const email = await screen.findByRole("textbox", { name: "Email" });
    await user.type(email, "ana@");
    expect(email).not.toHaveAttribute("aria-invalid");
    await user.tab();
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("This doesn't look like an email address.");
  });

  it("saves with no organization", async () => {
    const { user, api, onClose } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Name" }), "Ana Ruiz");
    expect(screen.getByRole("combobox", { name: "Organization" })).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(api.callsTo("POST /api/contacts")).toHaveLength(1));
    expect(api.callsTo("POST /api/contacts")[0].body).toEqual({
      name: "Ana Ruiz",
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      status: "lead",
    });
    expect(await screen.findByText("Contact saved")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it("clears a chosen organization with its first choice", async () => {
    const { user, api } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Name" }), "Ana Ruiz");
    const organization = screen.getByRole("combobox", { name: "Organization" });
    await user.click(organization);
    await user.click(await screen.findByRole("option", { name: "Northwind Labs" }));
    expect(organization).toHaveValue("Northwind Labs");
    await user.click(organization);
    await user.click(await screen.findByRole("option", { name: "No organization" }));
    expect(organization).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(api.callsTo("POST /api/contacts")).toHaveLength(1));
    expect(api.callsTo("POST /api/contacts")[0].body).toMatchObject({ organization_id: null });
  });
});
