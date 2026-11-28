import { useCallback, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router";

/**
 * A screen's state, kept in the URL so a refresh or the Back button brings
 * back exactly what was on screen. Values equal to their default are left out.
 */
export function useUrlState<S extends Record<string, string>>(defaults: S) {
  const [params, setParams] = useSearchParams();
  // `defaults` is compared by value, so a caller can write it inline.
  const key = JSON.stringify(defaults);
  const stableDefaults = useMemo(() => JSON.parse(key) as S, [key]);

  // The router renders a new address in a transition, so a second change made
  // before that render (a sort straight after a search) must build on the first.
  // `pending` holds the addresses asked for and not rendered yet.
  const pending = useRef<string[]>([]);
  useEffect(() => {
    const at = pending.current.indexOf(params.toString());
    // Rendered: drop it and the ones before it. Not ours, such as Back: drop them all.
    pending.current = at === -1 ? [] : pending.current.slice(at + 1);
  }, [params]);

  const state = useMemo(() => {
    const values = { ...stableDefaults } as Record<string, string>;
    for (const name of Object.keys(stableDefaults)) {
      const value = params.get(name);
      if (value !== null) values[name] = value;
    }
    return values as S;
  }, [params, stableDefaults]);

  const update = useCallback(
    (changes: Partial<S>, options?: { replace?: boolean }) => {
      const next = new URLSearchParams(pending.current.at(-1) ?? params);
      for (const [name, value] of Object.entries(changes)) {
        if (value === undefined || value === stableDefaults[name]) next.delete(name);
        else next.set(name, value as string);
      }
      pending.current.push(next.toString());
      setParams(next, { replace: options?.replace ?? false });
    },
    [params, setParams, stableDefaults],
  );

  return [state, update] as const;
}
