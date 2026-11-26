import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { BrowserRouter } from "react-router";
import { createQueryClient } from "@/shared/api/queryClient";
import { MessagesProvider } from "@/shared/ui/Messages";
import { TooltipProvider } from "@/shared/ui/Tooltip";

/** TanStack Query, the router, the tooltips and the message area. */
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <TooltipProvider delayDuration={300}>
          <MessagesProvider>{children}</MessagesProvider>
        </TooltipProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
