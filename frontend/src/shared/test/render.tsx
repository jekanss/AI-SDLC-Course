import { QueryClientProvider } from "@tanstack/react-query";
import { render as baseRender, type RenderOptions } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLayoutEffect, type ReactElement, type ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { createQueryClient } from "@/shared/api/queryClient";
import { startSession } from "@/shared/auth/session";
import { PageReadyContext } from "@/shared/lib/pageReady";
import { MessagesProvider } from "@/shared/ui/Messages";
import { TooltipProvider } from "@/shared/ui/Tooltip";

const where = { pathname: "/", search: "" };

/** The test's current address, as the router sees it. */
export function currentLocation() {
  return { ...where, params: new URLSearchParams(where.search) };
}

function LocationProbe() {
  const { pathname, search } = useLocation();
  useLayoutEffect(() => {
    where.pathname = pathname;
    where.search = search;
  }, [pathname, search]);
  return null;
}

type Options = Omit<RenderOptions, "wrapper"> & {
  /** The address to start at. */
  route?: string;
  /** A route pattern for the element, such as `/contacts/:id`. */
  path?: string;
  advanceTimers?: (ms: number) => void;
  /**
   * The pause between keys and clicks: none by default, so tests stay well under
   * their second. Radix's menus move the focus a task after each key, so a test
   * that walks one with the arrow keys passes 0.
   */
  userDelay?: number | null;
  /** False to render signed out. */
  signedIn?: boolean;
};

/** The session every test starts with, unless it asks to be signed out. It never needs renewing. */
export const TEST_SESSION = { accessToken: "test-token", refreshToken: null, expiresAt: 4_102_444_800 };

/**
 * Renders with every provider: TanStack Query, the router, tooltips and messages,
 * signed in unless `signedIn` is false.
 */
export function render(
  ui: ReactElement,
  { route = "/", path, advanceTimers, userDelay = null, signedIn = true, ...options }: Options = {},
) {
  // Each test starts with empty storage, so signed out is the starting point.
  if (signedIn) startSession(TEST_SESSION);
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <TooltipProvider delayDuration={0}>
          <MessagesProvider>
            <PageReadyContext.Provider value={() => undefined}>
              <LocationProbe />
              {children}
            </PageReadyContext.Provider>
          </MessagesProvider>
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  const element = path ? (
    <Routes>
      <Route path={path} element={ui} />
      <Route path="*" element={<LocationProbe />} />
    </Routes>
  ) : (
    ui
  );
  const user = userEvent.setup(advanceTimers ? { advanceTimers } : { delay: userDelay });
  return { user, client, ...baseRender(element, { wrapper, ...options }) };
}
