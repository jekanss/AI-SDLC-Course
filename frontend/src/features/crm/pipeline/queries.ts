import { useQuery } from "@tanstack/react-query";
import { api, type Schemas } from "@/shared/api/client";
import { keys } from "@/features/crm/common";
import type { Board } from "./pipelineMath";

export type Moved = Schemas["Moved"];

/** The whole board in one call: every deal by column, with the totals. */
export function usePipeline() {
  return useQuery({
    queryKey: keys.pipeline(),
    queryFn: () => api.get<Board>("/pipeline"),
  });
}
