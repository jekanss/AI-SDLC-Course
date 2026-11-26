import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { render } from "@/shared/test/render";
import { OpenPipelinePanel } from "./OpenPipelinePanel";
import { emptyDashboard, sampleDashboard } from "./testDashboard";

function setup(data = sampleDashboard()) {
  const result = render(<OpenPipelinePanel data={data} />);
  const panel = screen.getByRole("region", { name: "Open pipeline by stage" });
  return { ...result, panel };
}

describe("the open pipeline panel", () => {
  it("splits the bar by each stage's share of the open value, with the stage's figures under its part", () => {
    const { panel, container } = setup();
    const parts = [...container.querySelectorAll<HTMLElement>("[data-picture] a")];
    expect(parts.map((part) => part.dataset.stage)).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(parts.map((part) => part.style.flexGrow)).toEqual(["412000", "538500", "611000", "472000"]);
    expect(parts[0].closest('[aria-hidden="true"]')).not.toBeNull();

    const words = within(panel).getAllByRole("listitem");
    expect(words.map((li) => li.style.flexGrow)).toEqual(["412000", "538500", "611000", "472000"]);
    expect(words[0]).toHaveTextContent("New · 14");
    expect(words[0]).toHaveTextContent("$412,000");
    expect(words[0]).toHaveTextContent("exp. $41,200");
    const link = within(words[3]).getByRole("link");
    expect(link).toHaveAttribute("href", "/pipeline?stage=negotiation");
    // The visible " · 8" is hidden, and "8 deals" is read in its place.
    expect(link).toHaveAccessibleName(/^Negotiation\s?8 deals\s?\$472,000\s?exp\. \$354,000$/);
  });

  it("puts the words in four equal columns when a part is under 15% of the bar", () => {
    const data = sampleDashboard();
    // New is 100,000 of 1,721,500, under 6%.
    data.open.by_stage[0] = { stage: "new", deals: 2, value: 100_000, expected_revenue: 10_000 };
    const { panel } = setup(data);
    expect(within(panel).getByRole("list")).toHaveAttribute("data-layout", "even");
    expect(within(panel).getAllByRole("listitem")[0].style.flexGrow).toBe("");
  });

  it("keeps the words under their parts when every part is 15% or more", () => {
    const { panel } = setup();
    expect(within(panel).getByRole("list")).toHaveAttribute("data-layout", "aligned");
  });

  it("shows the open totals and the Open pipeline link", () => {
    const { panel } = setup();
    expect(panel).toHaveTextContent("Open $2,033,500 · expected $835,325");
    expect(within(panel).getByRole("link", { name: "Open pipeline" })).toHaveAttribute("href", "/pipeline");
  });

  it("says No open deals, with an empty bar, when there are none", () => {
    const { panel, container } = setup(emptyDashboard());
    expect(panel).toHaveTextContent("No open deals");
    expect(container.querySelectorAll("[data-picture] a")).toHaveLength(0);
  });

  it("has a table with each stage's figures", async () => {
    const { panel, user } = setup();
    await user.click(within(panel).getByRole("button", { name: "Table" }));
    const rows = within(panel).getAllByRole("row");
    expect(rows).toHaveLength(5);
    expect([...rows[2].querySelectorAll("th, td")].map((cell) => cell.textContent)).toEqual([
      "Qualified",
      "12",
      "$538,500",
      "$134,625",
    ]);
  });
});
