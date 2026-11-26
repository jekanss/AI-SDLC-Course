import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { PipelinePage } from "./PipelinePage";
import { sampleBoard } from "./testBoard";

function setup(route = "/pipeline") {
  mockApi({
    "GET /api/pipeline": sampleBoard(),
    "GET /api/counts": { open_deals: 4, organizations: 1, contacts: 1, deals: 5 },
    "GET /api/organizations/options": [],
    "GET /api/contacts/options": [],
  });
  return render(<PipelinePage />, { route });
}

describe("a column", () => {
  it("shows its stage, its number of deals, its total value and its expected revenue", async () => {
    setup();
    const proposal = await screen.findByRole("region", { name: "Proposal" });
    expect(within(proposal).getByRole("heading", { level: 2, name: "Proposal" })).toBeInTheDocument();
    expect(proposal).toHaveTextContent("3 deals");
    expect(proposal).toHaveTextContent("Total value $33,501");
    // 12,500 + 20,000 + 1,001 at 50%, rounded once.
    expect(proposal).toHaveTextContent("Expected $16,751");
    expect(within(proposal).getAllByRole("article")).toHaveLength(3);

    const empty = screen.getByRole("region", { name: "New" });
    expect(empty).toHaveTextContent("0 deals");
    expect(empty).toHaveTextContent("$0");
    expect(within(empty).queryAllByRole("article")).toHaveLength(0);
  });

  it("says Won and Lost are not in the open totals", async () => {
    setup();
    for (const name of ["Won", "Lost"]) {
      const column = await screen.findByRole("region", { name });
      expect(column).toHaveTextContent("Not in the open totals");
      expect(column).not.toHaveTextContent("Expected");
    }
    expect(screen.getByRole("region", { name: "Won" })).toHaveTextContent("$99,000");
  });

  it("leaves Won and Lost out of the board's totals", async () => {
    setup();
    await screen.findByRole("region", { name: "Proposal" });
    const figures = document.querySelector("header")!;
    expect(figures).toHaveTextContent("Open value$73,501");
    expect(figures).toHaveTextContent("Expected revenue$46,751");
    expect(figures).toHaveTextContent("Open deals4");
  });

  it("opens the deal form at its stage with +", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "New deal in Negotiation" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByRole("combobox", { name: /^Stage/ })).toHaveTextContent("Negotiation");
    expect(within(dialog).getByRole("textbox", { name: /^Probability/ })).toHaveValue("75");
  });

  it("opens the deal form at New from the header", async () => {
    const { user } = setup();
    await screen.findByRole("region", { name: "Proposal" });
    await user.click(screen.getByRole("button", { name: "New deal" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByRole("combobox", { name: /^Stage/ })).toHaveTextContent("New");
  });

  it("is brought into view by /pipeline?stage=, from the dashboard", async () => {
    const scrolled: Element[] = [];
    const spy = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
      scrolled.push(this);
    });
    setup("/pipeline?stage=negotiation");
    await screen.findByRole("region", { name: "Negotiation" });
    await vi.waitFor(() => expect(scrolled).toContain(screen.getByRole("region", { name: "Negotiation" })));
    spy.mockRestore();
  });
});
