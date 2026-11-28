import { QueryClientProvider } from "@tanstack/react-query";
import { render as baseRender, type RenderOptions } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLayoutEffect, type ReactElement, type ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { createQueryClient } from "@/shared/api/queryClient";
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
};

/** Renders with every provider: TanStack Query, the router, tooltips and messages. */
export function render(ui: ReactElement, { route = "/", path, advanceTimers, ...options }: Options = {}) {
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
  const user = userEvent.setup(advanceTimers ? { advanceTimers } : undefined);
  return { user, client, ...baseRender(element, { wrapper, ...options }) };
}
