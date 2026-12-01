import { act, screen } from "@testing-library/react";
import { useQuery } from "@tanstack/react-query";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { endSession } from "@/shared/auth/session";
import { mockApi } from "@/shared/test/mockApi";
import { currentLocation, render } from "@/shared/test/render";
import { SessionGate } from "./SessionGate";

function DealsPage() {
  const { search } = useLocation();
  const { data } = useQuery({ queryKey: ["deals"], queryFn: () => "Q3 Renewal" });
  return (
    <main>
      <h1>Deals</h1>
      <p>{`Asked for ${search}`}</p>
      <p>{data}</p>
    </main>
  );
}

function app() {
  return (
    <SessionGate>
      <Routes>
        <Route path="/deals" element={<DealsPage />} />
      </Routes>
    </SessionGate>
  );
}

describe("SessionGate", () => {
  it("shows the page asked for while signed in", async () => {
    render(app(), { route: "/deals?q=acme&page=2" });
    expect(await screen.findByText("Q3 Renewal")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sign in" })).not.toBeInTheDocument();
  });

  it("shows the sign-in screen at the same address, then the page asked for once signed in", async () => {
    mockApi({ "POST /api/auth/local": { access_token: "local-token", expires_at: 4_102_444_800 } });
    const { user } = render(app(), { route: "/deals?q=acme&page=2", signedIn: false });

    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(currentLocation()).toMatchObject({ pathname: "/deals", search: "?q=acme&page=2" });

    await user.click(screen.getByLabelText(/^Email/));
    await user.paste("sam@example.com");
    await user.click(screen.getByLabelText(/^Password/));
    await user.paste("accountable-local");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
    expect(screen.getByText("Asked for ?q=acme&page=2")).toBeInTheDocument();
  });

  it("shows the sign-in screen with the message when the session ends, and empties the cache", async () => {
    const { client } = render(app(), { route: "/deals" });
    expect(await screen.findByText("Q3 Renewal")).toBeInTheDocument();

    act(() => endSession());

    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Your session ended. Sign in again.");
    expect(currentLocation().pathname).toBe("/deals");
    expect(client.getQueryData(["deals"])).toBeUndefined();
  });
});
