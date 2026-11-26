import { useState, type ComponentType } from "react";

/**
 * Renders a dialog until it calls `onClose`, the way a page does, so whatever
 * comes after it (such as a message) can be reached.
 */
export function Closable<P extends { onClose: () => void }>({
  dialog: Dialog,
  ...props
}: P & { dialog: ComponentType<P> }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const dialogProps = {
    ...props,
    onClose: () => {
      props.onClose();
      setOpen(false);
    },
  } as unknown as P;
  return <Dialog {...dialogProps} />;
}
