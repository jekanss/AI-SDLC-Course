import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Gives the focus back to whatever had it when a dialog opened (spec: dialogs
 * give the focus back when they close).
 *
 * Radix gives it back to its own `Trigger`, but our dialogs open from state, with
 * no `Trigger`, so the focus fell to `body`. A layout effect runs before Radix
 * moves the focus into the dialog, so it still sees the button that opened it.
 * If that button is gone, for example after a delete, the focus goes to `main`.
 *
 * Pass the result as `onCloseAutoFocus` on the dialog's `Content`.
 */
export function useReturnFocus(open: boolean) {
  const opener = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (open) {
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
    }
  }, [open]);

  return useCallback((event: Event) => {
    event.preventDefault();
    const target = opener.current?.isConnected ? opener.current : document.getElementById("content");
    opener.current = null;
    target?.focus({ preventScroll: true });
  }, []);
}
