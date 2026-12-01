import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { PipelinePage } from "./PipelinePage";
import { sampleBoard } from "./testBoard";

function setup({ userDelay = null }: { userDelay?: number | null } = {}) {
  const board = sampleBoard();
  const api = mockApi({
    "GET /api/pipeline": board,
    "GET /api/counts": { open_deals: 4, organizations: 1, contacts: 1, deals: 5 },
    "POST /api/deals/:id/move": () => ({
      board,
      notice: { became_customer: null, offer_close_today: false, today: board.today },
    }),
  });
  return { api, ...render(<PipelinePage />, { route: "/pipeline", userDelay }) };
}

const cardNamed = async (name: string) => (await screen.findByRole("link", { name })).closest("article")!;

describe("a card", () => {
  it("shows the value, the initials, the name, the organization and the date", async () => {
    setup();
    const card = await cardNamed("Q3 Renewal");
    expect(card).toHaveTextContent("$12,500");
    expect(card).toHaveTextContent("AR");
    expect(card).toHaveTextContent("Northwind Labs");
    expect(within(card).getByText("Dec 15")).toHaveAttribute("datetime", "2026-12-15");
    // It's named by its parts, and says how to move it.
    expect(card).toHaveAccessibleName(/^Q3 Renewal \$12,500 Northwind Labs Main contact: Ana Ruiz Close date Dec 15$/);
    expect(card).toHaveAttribute("aria-roledescription", "deal card");
    expect(card).toHaveAccessibleDescription(/Press Space or Enter to pick up the card/);
  });

  it("is late with a Late badge and its date in Raspberry", async () => {
    setup();
    const late = await cardNamed("Fleet Upgrade");
    expect(within(late).getByText("Late")).toBeInTheDocument();
    expect(late).toHaveAccessibleName(/Late$/);
    const date = within(late).getByText("Nov 2").parentElement!;
    expect(date.className).toMatch(/late/);
    const onTime = await cardNamed("Q3 Renewal");
    expect(within(onTime).queryByText("Late")).toBeNull();
  });
});

describe("the Move menu", () => {
  it("opens with its button", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "Move Q3 Renewal" }));
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Move to stage…" })).toBeInTheDocument();
  });

  it("opens with the M key on the card", async () => {
    const { user } = setup();
    (await cardNamed("Fleet Upgrade")).focus();
    await user.keyboard("m");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
  });

  it("lists the five other stages under Move to stage, and puts the card at the top", async () => {
    // Walking a Radix submenu with the arrow keys needs the pause between keys.
    const { user, api } = setup({ userDelay: 0 });
    (await cardNamed("Fleet Upgrade")).focus();
    await user.keyboard("m");
    await screen.findByRole("menu");
    await user.keyboard("{ArrowRight}");
    const submenu = (await screen.findAllByRole("menu")).at(-1)!;
    const stages = within(submenu).getAllByRole("menuitem");
    expect(stages.map((item) => item.textContent)).toEqual(["New", "Qualified", "Negotiation", "Won", "Lost"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    expect(document.querySelector("[data-announcer]")).toHaveTextContent(
      "Fleet Upgrade moved to column Won, position 1 of 2",
    );
    expect(api.callsTo("POST /api/deals/:id/move")).toEqual([
      expect.objectContaining({ path: "/api/deals/2/move", body: { stage: "won", index: 0 } }),
    ]);
  });

  // One card per test, since each move redraws the whole board.
  it.each([
    ["Fleet Upgrade", 0],
    ["Site Licence", 1],
  ])("moves a card one place up with Move up: %s, to index %i", async (name, index) => {
    const { user, api } = setup();
    await user.click(await screen.findByRole("button", { name: `Move ${name}` }));
    await user.click(await screen.findByRole("menuitem", { name: "Move up" }));
    expect(api.callsTo("POST /api/deals/:id/move").map((call) => call.body)).toEqual([{ stage: "proposal", index }]);
  });

  it("can't move the top card up or the bottom card down", async () => {
    const { user } = setup();
    await user.click(await screen.findByRole("button", { name: "Move Q3 Renewal" }));
    expect(await screen.findByRole("menuitem", { name: "Move up" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("menuitem", { name: "Move down" })).not.toHaveAttribute("aria-disabled");
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: "Move Site Licence" }));
    expect(await screen.findByRole("menuitem", { name: "Move down" })).toHaveAttribute("aria-disabled", "true");
    // A card alone in its column can go neither way.
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: "Move Data Platform" }));
    expect(await screen.findByRole("menuitem", { name: "Move up" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("menuitem", { name: "Move down" })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("moving with the keyboard", () => {
  it("picks up with Space, moves with the arrows, says each step, and drops with Space", async () => {
    const { user, api } = setup();
    const card = await cardNamed("Q3 Renewal");
    card.focus();
    const live = document.querySelector("[data-announcer]")!;
    await user.keyboard(" ");
    expect(live).toHaveTextContent("Picked up Q3 Renewal. Column Proposal, position 1 of 3");
    await user.keyboard("{ArrowDown}");
    expect(live).toHaveTextContent("Q3 Renewal moved to column Proposal, position 2 of 3");
    await user.keyboard("{ArrowRight}");
    expect(live).toHaveTextContent("Q3 Renewal moved to column Negotiation, position 2 of 2");
    // The card keeps the focus in its new column.
    expect(document.activeElement).toHaveAccessibleName(/^Q3 Renewal/);
    await user.keyboard(" ");
    expect(live).toHaveTextContent("Dropped Q3 Renewal in column Negotiation, position 2 of 2");
    expect(api.callsTo("POST /api/deals/:id/move").map((call) => call.body)).toEqual([
      { stage: "negotiation", index: 1 },
    ]);
  });

  it("puts the card back with Escape, without saving", async () => {
    const { user, api } = setup();
    (await cardNamed("Q3 Renewal")).focus();
    await user.keyboard("{Enter}{ArrowRight}{ArrowRight}{Escape}");
    expect(document.querySelector("[data-announcer]")).toHaveTextContent(
      "Move cancelled. Q3 Renewal is back in column Proposal, position 1 of 3",
    );
    expect(api.callsTo("POST /api/deals/:id/move")).toHaveLength(0);
    expect(
      within(screen.getByRole("region", { name: "Proposal" })).getByRole("link", { name: "Q3 Renewal" }),
    ).toBeInTheDocument();
  });
});
