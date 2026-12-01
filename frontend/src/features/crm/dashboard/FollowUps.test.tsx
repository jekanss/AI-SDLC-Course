import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { FollowUpsPanel } from "./FollowUps";
import { emptyDashboard, sampleDashboard } from "./testDashboard";

const item = (description: string) => screen.getByText(description).closest("li")!;

describe("the follow-ups", () => {
  it("list the overdue ones first, then those coming up", () => {
    render(<FollowUpsPanel data={sampleDashboard()} />);
    const headings = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(headings).toEqual(["Overdue · 2", "Coming up · 3"]);
    const overdue = screen.getByRole("region", { name: "Overdue · 2" });
    expect(within(overdue).getAllByRole("listitem")).toHaveLength(2);
  });

  it("show each one's date block, description, type, record, organization or Deal, and distance", () => {
    render(<FollowUpsPanel data={sampleDashboard()} />);
    const call = item("Confirm pallet volumes for the Q1 contract");
    expect(call.querySelector("time")).toHaveAttribute("dateTime", "2026-11-19");
    expect(call.querySelector("time")).toHaveAttribute("data-overdue", "true");
    expect(call.querySelector("time")).toHaveTextContent("Nov19");
    expect(call).toHaveTextContent("Call·Daniel Brennan·Halvorsen Freight");
    expect(within(call).getByRole("link", { name: "Daniel Brennan" })).toHaveAttribute("href", "/contacts/5");
    expect(call).toHaveTextContent("7 days overdue");

    const note = item("Check whether procurement has signed off");
    expect(note).toHaveTextContent("Note·Claims portal build·Deal");
    expect(within(note).getByRole("link", { name: "Claims portal build" })).toHaveAttribute("href", "/deals/7");
    expect(note).toHaveTextContent("2 days overdue");

    expect(item("Send the updated quote")).toHaveTextContent("Today");
    expect(item("Send the updated quote").querySelector("time")).not.toHaveAttribute("data-overdue");
    expect(item("Intro call with their CFO")).toHaveTextContent("Tomorrow");
    expect(item("Prepare the demo environment")).toHaveTextContent("Monday");
  });

  it("drop one from the list when Done is ticked, and save it", async () => {
    const api = mockApi({ "PATCH /api/activities/:id": { id: 11 } });
    const { user } = render(<FollowUpsPanel data={sampleDashboard()} />);
    await user.click(screen.getByRole("checkbox", { name: "Done: Confirm pallet volumes for the Q1 contract" }));

    expect(screen.queryByText("Confirm pallet volumes for the Q1 contract")).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Overdue · 1" })).toBeInTheDocument();
    // The focus moves on to the next follow-up.
    expect(screen.getByRole("checkbox", { name: "Done: Check whether procurement has signed off" })).toHaveFocus();
    await vi.waitFor(() => expect(api.callsTo("PATCH /api/activities/:id")).toHaveLength(1));
    expect(api.callsTo("PATCH /api/activities/:id")[0]).toMatchObject({
      path: "/api/activities/11",
      body: { done: true },
    });
  });

  it("put one back, and say why, when it can't be saved", async () => {
    mockApi({ "PATCH /api/activities/:id": { status: 500, body: { detail: "Database is locked" } } });
    const { user } = render(<FollowUpsPanel data={sampleDashboard()} />);
    await user.click(screen.getByRole("checkbox", { name: "Done: Send the updated quote" }));
    expect(await screen.findByText("Send the updated quote")).toBeInTheDocument();
    // Radix reads a new message out through a second, short-lived status of its own.
    const [message] = await screen.findAllByRole("status");
    expect(message).toHaveTextContent(/./);
    expect(screen.getByRole("heading", { level: 3, name: "Coming up · 3" })).toBeInTheDocument();
  });

  it("say Nothing due this week when there are none, or once the last is done", async () => {
    render(<FollowUpsPanel data={emptyDashboard()} />);
    expect(screen.getByRole("region", { name: "Follow-ups" })).toHaveTextContent("Nothing due this week");
    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
  });

  it("say Nothing due this week once the last one is done", async () => {
    mockApi({ "PATCH /api/activities/:id": { id: 13 } });
    const data = emptyDashboard();
    data.follow_ups.upcoming = sampleDashboard().follow_ups.upcoming.slice(0, 1);
    const { user } = render(<FollowUpsPanel data={data} />);
    await user.click(screen.getByRole("checkbox", { name: "Done: Send the updated quote" }));
    expect(screen.getByText("Nothing due this week")).toHaveFocus();
  });
});
