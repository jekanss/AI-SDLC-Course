import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi, type ApiCall } from "@/shared/test/mockApi";
import { Closable } from "@/shared/test/Closable";
import { render } from "@/shared/test/render";
import { DealFormDialog } from "./DealForm";

const TODAY = "2026-11-26";
const northwind = { id: 1, name: "Northwind Labs" };
const acme = { id: 2, name: "Acme Corp" };
const ana = { id: 7, name: "Ana Ruiz", organization: northwind };

const organizationOptions = [northwind, acme];
const contactOptions = [ana, { id: 8, name: "Ben Ito", organization: null }];

function savedDeal(
  body: Record<string, unknown>,
  notice: Partial<{ became_customer: unknown; offer_close_today: boolean }> = {},
) {
  return {
    deal: {
      id: 12,
      name: body.name,
      organization: null,
      contact: null,
      stage: body.stage ?? "new",
      value: body.value ?? 0,
      probability: body.probability ?? 10,
      expected_revenue: 0,
      close_date: body.close_date ?? TODAY,
      late: false,
      position: 0,
      counts: { activities: 0 },
      created_at: "2026-11-26T15:00:00Z",
      updated_at: "2026-11-26T15:00:00Z",
      today: TODAY,
    },
    notice: { became_customer: null, offer_close_today: false, today: TODAY, ...notice },
  };
}

const existing = {
  id: 12,
  name: "Q3 Renewal",
  organization: northwind,
  contact: { id: 7, name: "Ana Ruiz" },
  stage: "negotiation",
  value: 48000,
  probability: 75,
  expected_revenue: 36000,
  close_date: "2026-12-10",
  late: false,
  position: 0,
  counts: { activities: 5 },
  created_at: "2026-09-01T15:00:00Z",
  updated_at: "2026-11-20T15:00:00Z",
  today: TODAY,
};

function setup(routes: Record<string, unknown> = {}, props: Partial<Parameters<typeof DealFormDialog>[0]> = {}) {
  const api = mockApi({
    "GET /api/organizations/options": organizationOptions,
    "GET /api/contacts/options": contactOptions,
    "POST /api/deals": (call: ApiCall) => ({ status: 201, body: savedDeal(call.body as Record<string, unknown>) }),
    ...routes,
  });
  const onClose = vi.fn();
  const view = render(<Closable dialog={DealFormDialog} onClose={onClose} {...props} />);
  return { api, onClose, ...view };
}

async function fillRequired(user: ReturnType<typeof setup>["user"]) {
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Support Renewal");
  await user.type(screen.getByRole("textbox", { name: "Value in USD" }), "42000");
  await user.type(screen.getByRole("textbox", { name: "Close date" }), "12/15/2026");
}

async function pick(user: ReturnType<typeof setup>["user"], field: string, option: string) {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: new RegExp(`^${option}`) }));
}

describe("DealForm", () => {
  describe("errors", () => {
    it("shows an error under a field when the user leaves it", async () => {
      const { user } = setup();
      const name = await screen.findByRole("textbox", { name: "Name" });
      await user.click(name);
      await user.tab();
      expect(await screen.findByText("This is required.")).toBeInTheDocument();
      expect(name).toHaveAttribute("aria-invalid", "true");
      expect(name).toHaveAccessibleDescription("This is required.");
    });

    it("shows every error when the user saves, and sends nothing", async () => {
      const { user, api } = setup();
      await user.click(await screen.findByRole("button", { name: "Save" }));
      expect(screen.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription("This is required.");
      expect(screen.getByRole("textbox", { name: "Value in USD" })).toHaveAccessibleDescription("This is required.");
      expect(screen.getByRole("textbox", { name: "Close date" })).toHaveAccessibleDescription(
        expect.stringContaining("This is required."),
      );
      expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
      expect(api.callsTo("POST /api/deals")).toHaveLength(0);
    });

    it("marks required fields in words and with an asterisk", async () => {
      setup();
      const dialog = await screen.findByRole("dialog", { name: "New deal" });
      const label = within(dialog).getByText("Name", { selector: "label" });
      const mark = label.parentElement!;
      expect(mark).toHaveTextContent("Name* required");
      expect(within(mark).getByText("*")).toHaveAttribute("aria-hidden", "true");
      // Organization and main contact are optional.
      expect(within(dialog).getByText("Organization", { selector: "label" }).parentElement).not.toHaveTextContent(
        "required",
      );
    });

    it("shows a value out of range with its range", async () => {
      const { user } = setup();
      const value = await screen.findByRole("textbox", { name: "Value in USD" });
      await user.type(value, "2000000000");
      await user.tab();
      expect(value).toHaveAccessibleDescription("Enter a number from $0 to $1,000,000,000.");
    });

    it("shows the server's field errors under their fields", async () => {
      const { user } = setup({
        "POST /api/deals": { status: 422, body: { error: { code: "validation", fields: { name: "too_long" } } } },
      });
      await screen.findByRole("dialog", { name: "New deal" });
      await fillRequired(user);
      await user.click(screen.getByRole("button", { name: "Save" }));
      const name = screen.getByRole("textbox", { name: "Name" });
      await vi.waitFor(() => expect(name).toHaveAccessibleDescription("This is too long."));
      expect(name).toHaveAttribute("aria-invalid", "true");
      // The dialog keeps what was typed.
      expect(name).toHaveValue("Support Renewal");
    });
  });

  describe("filling in", () => {
    it("fills in a stage's probability, and keeps a figure typed after it", async () => {
      const { user, api } = setup();
      await screen.findByRole("dialog", { name: "New deal" });
      const probability = screen.getByRole("textbox", { name: "Probability in %" });
      expect(probability).toHaveValue("10");

      await user.click(screen.getByRole("combobox", { name: "Stage" }));
      await user.click(await screen.findByRole("option", { name: "Proposal" }));
      expect(probability).toHaveValue("50");

      await user.clear(probability);
      await user.type(probability, "35");
      await fillRequired(user);
      await user.click(screen.getByRole("button", { name: "Save" }));
      await vi.waitFor(() => expect(api.callsTo("POST /api/deals")).toHaveLength(1));
      expect(api.callsTo("POST /api/deals")[0].body).toEqual({
        name: "Support Renewal",
        organization_id: null,
        contact_id: null,
        stage: "proposal",
        value: 42000,
        probability: 35,
        close_date: "2026-12-15",
      });
    });

    it("fills in an empty organization from the main contact", async () => {
      const { user } = setup();
      await screen.findByRole("dialog", { name: "New deal" });
      await pick(user, "Main contact", "Ana Ruiz");
      expect(screen.getByRole("combobox", { name: "Main contact" })).toHaveValue("Ana Ruiz");
      expect(screen.getByRole("combobox", { name: "Organization" })).toHaveValue("Northwind Labs");
    });

    it("leaves a chosen organization alone", async () => {
      const { user } = setup();
      await screen.findByRole("dialog", { name: "New deal" });
      await pick(user, "Organization", "Acme Corp");
      await pick(user, "Main contact", "Ana Ruiz");
      expect(screen.getByRole("combobox", { name: "Organization" })).toHaveValue("Acme Corp");
    });
  });

  it("disables Save while saving", async () => {
    let finish: (value: unknown) => void = () => undefined;
    const { user } = setup({
      "POST /api/deals": (call: ApiCall) =>
        new Promise((resolve) => {
          finish = () => resolve({ status: 201, body: savedDeal(call.body as Record<string, unknown>) });
        }),
    });
    await screen.findByRole("dialog", { name: "New deal" });
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Saving…" })).toBeDisabled();
    finish(null);
    expect(await screen.findByText("Deal saved")).toBeInTheDocument();
  });

  describe("closing", () => {
    it("asks before discarding changes, on Escape and on Cancel", async () => {
      const { user, onClose } = setup();
      await user.type(await screen.findByRole("textbox", { name: "Name" }), "Half a name");

      await user.keyboard("{Escape}");
      const ask = await screen.findByRole("alertdialog", { name: "Discard changes?" });
      await user.click(within(ask).getByRole("button", { name: "Keep editing" }));
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Half a name");

      await user.click(screen.getByRole("button", { name: "Cancel" }));
      await user.click(
        within(await screen.findByRole("alertdialog", { name: "Discard changes?" })).getByRole("button", {
          name: "Discard changes",
        }),
      );
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("just closes an unchanged form, on Escape", async () => {
      const { user, onClose } = setup();
      await screen.findByRole("dialog", { name: "New deal" });
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("just closes an unchanged form, on Cancel", async () => {
      const { user, onClose } = setup();
      await user.click(await screen.findByRole("button", { name: "Cancel" }));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  describe("the messages after saving", () => {
    it("says the main contact is now a customer", async () => {
      const { user } = setup({
        "POST /api/deals": (call: ApiCall) => ({
          status: 201,
          body: savedDeal(call.body as Record<string, unknown>, { became_customer: { id: 7, name: "Ana Ruiz" } }),
        }),
      });
      await screen.findByRole("dialog", { name: "New deal" });
      await fillRequired(user);
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(await screen.findByText("Deal saved")).toBeInTheDocument();
      expect(await screen.findByText("Ana Ruiz is now a customer")).toBeInTheDocument();
    });

    it("offers to set the close date to today after a move to Won", async () => {
      const { user, api } = setup(
        {
          "GET /api/deals/:id": existing,
          "PATCH /api/deals/:id": (call: ApiCall) => {
            const body = call.body as Record<string, unknown>;
            if ("stage" in body) {
              return savedDeal(body, { became_customer: { id: 7, name: "Ana Ruiz" }, offer_close_today: true });
            }
            return savedDeal({ ...existing, ...body });
          },
        },
        { id: 12 },
      );
      await screen.findByRole("dialog", { name: "Edit deal" });
      expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Q3 Renewal");
      await user.click(screen.getByRole("combobox", { name: "Stage" }));
      await user.click(await screen.findByRole("option", { name: "Won" }));
      await user.click(screen.getByRole("button", { name: "Save" }));

      expect(await screen.findByText("Ana Ruiz is now a customer")).toBeInTheDocument();
      // Radix reads the message out through a copy of its own text first, so the button may come a moment later.
      await user.click(await screen.findByRole("button", { name: "Set close date to today" }));
      await vi.waitFor(() => expect(api.callsTo("PATCH /api/deals/:id")).toHaveLength(2));
      expect(api.callsTo("PATCH /api/deals/:id")[1].body).toEqual({ close_date: TODAY });
      expect(await screen.findByText("Close date set to today")).toBeInTheDocument();
    });
  });
});
