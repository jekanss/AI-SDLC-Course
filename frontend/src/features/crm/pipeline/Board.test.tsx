import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { STAGES } from "@/features/crm/common";
import { mockApi } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { PipelinePage } from "./PipelinePage";
import { moveCard } from "./pipelineMath";
import { sampleBoard } from "./testBoard";

const notice = { became_customer: null, offer_close_today: false, today: "2026-11-26" };

function setup() {
  const board = sampleBoard();
  const api = mockApi({
    "GET /api/pipeline": board,
    "GET /api/counts": { open_deals: 4, organizations: 1, contacts: 1, deals: 5 },
    "POST /api/deals/:id/move": (call: { params: { id: string }; body: unknown }) => {
      const { stage, index } = call.body as { stage: (typeof STAGES)[number]; index: number };
      return { board: moveCard(board, Number(call.params.id), stage, index), notice };
    },
  });
  return { api, ...render(<PipelinePage />, { route: "/pipeline" }) };
}

const cardNamed = async (name: string) => (await screen.findByRole("link", { name })).closest("article")!;
const announcer = () => document.querySelector("[data-announcer]")!;
const column = (stage: string) => screen.getByRole("region", { name: stage });
const moves = (api: ReturnType<typeof setup>["api"]) =>
  api.callsTo("POST /api/deals/:id/move").map((call) => ({ id: call.params.id, ...(call.body as object) }));

describe("moving with the keyboard", () => {
  it("saves nothing when a card is dropped where it was picked up", async () => {
    const { user, api } = setup();
    (await cardNamed("Q3 Renewal")).focus();
    await user.keyboard(" ");
    await user.keyboard(" ");
    expect(announcer()).toHaveTextContent("Dropped Q3 Renewal in column Proposal, position 1 of 3");
    expect(moves(api)).toEqual([]);
  });

  it("goes no further than the top of its column or the first column", async () => {
    const { user } = setup();
    (await cardNamed("Q3 Renewal")).focus();
    await user.keyboard(" ");
    await user.keyboard("{ArrowUp}");
    expect(announcer()).toHaveTextContent("Picked up Q3 Renewal. Column Proposal, position 1 of 3");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(announcer()).toHaveTextContent("Q3 Renewal moved to column New, position 1 of 1");
    await user.keyboard("{ArrowLeft}");
    expect(announcer()).toHaveTextContent("Q3 Renewal moved to column New, position 1 of 1");
    await user.keyboard("{ArrowDown}");
    expect(announcer()).toHaveTextContent("Q3 Renewal moved to column New, position 1 of 1");
  });

  it("puts a held card back when the focus leaves with Tab", async () => {
    const { user, api } = setup();
    (await cardNamed("Q3 Renewal")).focus();
    await user.keyboard("{Enter}{ArrowRight}{Tab}");
    expect(announcer()).toHaveTextContent("Move cancelled. Q3 Renewal is back in column Proposal, position 1 of 3");
    expect(within(column("Proposal")).getByRole("link", { name: "Q3 Renewal" })).toBeInTheDocument();
    expect(moves(api)).toEqual([]);
  });

  it("puts a held card back on a click anywhere else", async () => {
    const { user, api } = setup();
    (await cardNamed("Q3 Renewal")).focus();
    await user.keyboard("{Enter}{ArrowRight}");
    expect(within(column("Negotiation")).getByRole("link", { name: "Q3 Renewal" })).toBeInTheDocument();
    await user.click(screen.getByRole("heading", { level: 1, name: "Pipeline" }));
    expect(announcer()).toHaveTextContent("Move cancelled. Q3 Renewal is back in column Proposal, position 1 of 3");
    expect(within(column("Proposal")).getByRole("link", { name: "Q3 Renewal" })).toBeInTheDocument();
    expect(moves(api)).toEqual([]);
  });

  it("ignores the keys of another card while one is held", async () => {
    const { user, api } = setup();
    (await cardNamed("Q3 Renewal")).focus();
    await user.keyboard(" ");
    (await cardNamed("Site Licence")).focus();
    await user.keyboard("{ArrowRight}");
    expect(within(column("Proposal")).getByRole("link", { name: "Site Licence" })).toBeInTheDocument();
    expect(moves(api)).toEqual([]);
  });
});

describe("a move", () => {
  it("opens the deal when the card is clicked", async () => {
    const { user } = setup();
    const card = await cardNamed("Fleet Upgrade");
    await user.click(within(card).getByText("$20,000"));
    expect(currentLocation().pathname).toBe("/deals/2");
  });

  it("puts the card back and says why when the move fails", async () => {
    const { user, api } = setup();
    api.on("POST /api/deals/:id/move", { status: 500, body: { error: { code: "server_error" } } });
    (await cardNamed("Q3 Renewal")).focus();
    await user.keyboard(" {ArrowRight} ");
    expect(
      await screen.findByText("Q3 Renewal wasn't moved. Something went wrong on the server. Try again."),
    ).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(within(column("Proposal")).getByRole("link", { name: "Q3 Renewal" })).toBeInTheDocument(),
    );
  });

  it("says when the move made the main contact a customer", async () => {
    const { user, api } = setup();
    const board = sampleBoard();
    api.on("POST /api/deals/:id/move", {
      board: moveCard(board, 4, "won", 0),
      notice: { ...notice, became_customer: { id: 7, name: "Ana Ruiz" } },
    });
    (await cardNamed("Data Platform")).focus();
    await user.keyboard(" {ArrowRight} ");
    expect(await screen.findByText("Ana Ruiz is now a customer")).toBeInTheDocument();
    expect(within(column("Won")).getByRole("link", { name: "Data Platform" })).toBeInTheDocument();
  });

  it("offers to set the close date to today after a move to Won", async () => {
    const { user, api } = setup();
    api.on("PATCH /api/deals/:id", {});
    api.on("POST /api/deals/:id/move", {
      board: moveCard(sampleBoard(), 4, "won", 0),
      notice: { ...notice, offer_close_today: true },
    });
    (await cardNamed("Data Platform")).focus();
    await user.keyboard(" {ArrowRight} ");
    expect(await screen.findByText("The close date isn't today.")).toBeInTheDocument();
    // Radix reads the message out through a copy of its own text first, so the button may come a moment later.
    (await screen.findByRole("button", { name: "Set close date to today" })).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Close date set to today")).toBeInTheDocument();
    expect(api.callsTo("PATCH /api/deals/:id")[0].body).toEqual({ close_date: "2026-11-26" });
  });
});

// jsdom lays nothing out, so each column and card gets the box it has on a
// real board: columns side by side, cards stacked in them.
const COLUMN_WIDTH = 300;
const CARD_HEIGHT = 120;

function layOutBoard() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const section = this.closest("section[data-stage]");
    if (!section) return new DOMRect(0, 0, 0, 0);
    const left = STAGES.indexOf(section.getAttribute("data-stage") as (typeof STAGES)[number]) * COLUMN_WIDTH;
    if (this === section) return new DOMRect(left, 0, COLUMN_WIDTH - 20, 2000);
    const card = this.closest("[data-card]");
    if (!card) return new DOMRect(0, 0, 0, 0);
    const index = [...section.querySelectorAll("[data-card]")].indexOf(card);
    return new DOMRect(left + 10, 100 + index * CARD_HEIGHT, COLUMN_WIDTH - 40, CARD_HEIGHT - 20);
  });
}

/**
 * Drags with the mouse from one point to another, in steps, as a hand does:
 * halfway to start the drag, then the rest of the way. Each step redraws the
 * board, so there are no more than that.
 */
async function drag(element: Element, from: { x: number; y: number }, to: { x: number; y: number }) {
  const pointer = { isPrimary: true, button: 0, pointerId: 1 };
  await act(async () => {
    fireEvent.pointerDown(element, { ...pointer, clientX: from.x, clientY: from.y });
  });
  for (const share of [0.5, 1]) {
    const x = from.x + (to.x - from.x) * share;
    const y = from.y + (to.y - from.y) * share;
    await act(async () => {
      fireEvent.pointerMove(document, { ...pointer, clientX: x, clientY: y });
    });
  }
}

async function drop(at: { x: number; y: number }) {
  await act(async () => {
    fireEvent.pointerUp(document, { isPrimary: true, button: 0, pointerId: 1, clientX: at.x, clientY: at.y });
  });
}

const centerOf = (stage: string, index: number) => ({
  x: STAGES.indexOf(stage as (typeof STAGES)[number]) * COLUMN_WIDTH + 140,
  y: 100 + index * CARD_HEIGHT + 50,
});

describe("moving with the mouse", () => {
  it("drops a card in another column, under its cards", async () => {
    const { api } = setup();
    const card = await cardNamed("Q3 Renewal");
    layOutBoard();
    const below = { x: centerOf("negotiation", 0).x, y: 1500 };
    await drag(card, centerOf("proposal", 0), below);
    await drop(below);
    expect(announcer()).toHaveTextContent("Dropped Q3 Renewal in column Negotiation, position 2 of 2");
    await vi.waitFor(() => expect(moves(api)).toEqual([{ id: "1", stage: "negotiation", index: 1 }]));
  });

  it("drops a card on another card of its own column, taking its place", async () => {
    const { api } = setup();
    const card = await cardNamed("Q3 Renewal");
    layOutBoard();
    await drag(card, centerOf("proposal", 0), centerOf("proposal", 2));
    await drop(centerOf("proposal", 2));
    await vi.waitFor(() => expect(moves(api)).toEqual([{ id: "1", stage: "proposal", index: 2 }]));
  });

  it("puts the card back when the drag is cancelled with Escape", async () => {
    const { api } = setup();
    const card = await cardNamed("Q3 Renewal");
    layOutBoard();
    await drag(card, centerOf("proposal", 0), centerOf("won", 0));
    await act(async () => {
      fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
    });
    expect(within(column("Proposal")).getByRole("link", { name: "Q3 Renewal" })).toBeInTheDocument();
    expect(moves(api)).toEqual([]);
  });
});
