import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { render } from "@/shared/test/render";
import { DashboardTiles } from "./DashboardTiles";
import { emptyDashboard, sampleDashboard } from "./testDashboard";

const tile = (name: string) => screen.getByRole("region", { name });

describe("the dashboard's tiles", () => {
  it("show each figure short, with the full amount in its accessible name", () => {
    render(<DashboardTiles data={sampleDashboard()} />);

    const open = tile("Open pipeline");
    expect(within(open).getByText("$2.0M")).toHaveAttribute("aria-hidden", "true");
    expect(within(open).getByText("$2,033,500")).toHaveClass("visually-hidden");
    expect(open).toHaveTextContent("44 open deals");

    const expected = tile("Expected revenue");
    expect(within(expected).getByText("$835K")).toBeInTheDocument();
    expect(within(expected).getByText("$835,325")).toBeInTheDocument();
    expect(expected).toHaveTextContent("Weighted by probability");
    expect(expected).toHaveTextContent("41% of open value");

    const month = tile("Won this month");
    expect(within(month).getByText("$118,400", { selector: ".visually-hidden" })).toBeInTheDocument();
    expect(month).toHaveTextContent("3 deals · down 16% on October");
    expect(month).toHaveTextContent("Oct$141,700");
    expect(month).toHaveTextContent("Nov$118,400");

    const year = tile("Won in 12 months");
    expect(within(year).getByText("$1.1M")).toBeInTheDocument();
    expect(within(year).getByText("$1,086,200")).toBeInTheDocument();
    expect(year).toHaveTextContent("30 deals won · 15 lost");
    expect(year).toHaveTextContent("Win rate 67%");
  });

  it("show the full amount in a tooltip from the keyboard", async () => {
    const { user } = render(<DashboardTiles data={sampleDashboard()} />);
    await user.tab();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("$2,033,500");
  });

  it("hide their pictures from screen readers", () => {
    const { container } = render(<DashboardTiles data={sampleDashboard()} />);
    const pictures = container.querySelectorAll("[data-picture]");
    // The stacked bar, the meter, the two month bars and the ring.
    expect(pictures).toHaveLength(5);
    for (const picture of pictures) expect(picture.closest('[aria-hidden="true"]')).not.toBeNull();
    // The stacked bar has one part per open stage, in the stages' colors.
    const parts = within(tile("Open pipeline")).getByText("New").closest("[data-picture]")!.querySelectorAll("i");
    expect([...parts].map((part) => part.getAttribute("data-stage"))).toEqual([
      "new",
      "qualified",
      "proposal",
      "negotiation",
    ]);
    expect((parts[0] as HTMLElement).style.background).toBe("var(--stage-new)");
  });

  it("say so in words when there are no open deals and nothing closed, and leave the pictures empty", () => {
    const { container } = render(<DashboardTiles data={emptyDashboard()} />);
    expect(tile("Open pipeline")).toHaveTextContent("No open deals");
    expect(tile("Expected revenue")).toHaveTextContent("No open deals");
    expect(tile("Won this month")).toHaveTextContent("Nothing won in October or November");
    expect(tile("Won in 12 months")).toHaveTextContent("No deals closed yet");
    expect(tile("Won in 12 months")).not.toHaveTextContent("%");
    for (const picture of container.querySelectorAll("[data-picture]")) {
      expect(picture.querySelectorAll("i, circle + circle")).toHaveLength(0);
    }
    expect(within(tile("Open pipeline")).getByText("$0", { selector: "[aria-hidden]" })).toBeInTheDocument();
  });

  it("say when this month is up on last month", () => {
    const data = sampleDashboard();
    data.this_month = { revenue: 170_040, deals: 4 };
    render(<DashboardTiles data={data} />);
    expect(tile("Won this month")).toHaveTextContent("4 deals · up 20% on October");
  });
});
