import { createContext, useContext, useEffect } from "react";

/**
 * Each screen says when its data is on screen, and the frame marks `main` with
 * `data-ready="true"`. The speed tests time a screen up to that mark.
 */
export const PageReadyContext = createContext<(ready: boolean) => void>(() => undefined);

export function usePageReady(ready: boolean) {
  const setReady = useContext(PageReadyContext);
  useEffect(() => {
    setReady(ready);
  }, [ready, setReady]);
  useEffect(() => () => setReady(false), [setReady]);
}
