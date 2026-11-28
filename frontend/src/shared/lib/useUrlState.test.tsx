import { act } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { describe, expect, it } from "vitest";
import { currentLocation, render } from "@/shared/test/render";
import { useUrlState } from "./useUrlState";

const DEFAULTS = { q: "", sort: "name", page: "1" };
let update: ReturnType<typeof useUrlState<typeof DEFAULTS>>[1] = () => undefined;

function Probe() {
  const [state, set] = useUrlState(DEFAULTS);
  useLayoutEffect(() => {
    update = set;
  }, [set]);
  return <p>{JSON.stringify(state)}</p>;
}

describe("useUrlState", () => {
  it("reads the state from the URL, with defaults", () => {
    const { container } = render(<Probe />, { route: "/contacts?q=ana&page=3" });
    expect(JSON.parse(container.textContent!)).toEqual({ q: "ana", sort: "name", page: "3" });
  });

  it("leaves defaults out of the URL", () => {
    render(<Probe />, { route: "/contacts?page=3" });
    act(() => update({ q: "ana", page: "1" }));
    expect(currentLocation().search).toBe("?q=ana");
  });

  it("keeps a change made before the last one was rendered", () => {
    render(<Probe />, { route: "/contacts" });
    // A sort straight after a search, before the router renders the search.
    act(() => {
      update({ q: "ana" });
      update({ sort: "email" });
    });
    expect(currentLocation().params.get("q")).toBe("ana");
    expect(currentLocation().params.get("sort")).toBe("email");
  });
});
