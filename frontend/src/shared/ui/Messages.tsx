import * as Toast from "@radix-ui/react-toast";
import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import styles from "./Messages.module.css";

export type MessageAction = { label: string; onClick: () => void };
export type MessageInput = { text: string; action?: MessageAction };
type Message = MessageInput & { id: number; path: string };

type Api = { show: (message: MessageInput) => void };

const MessagesContext = createContext<Api>({ show: () => undefined });

/** Shows a short message at the bottom of the screen, read out by screen readers. */
export function useMessages(): Api {
  return useContext(MessagesContext);
}

const DURATION = 5000;

/**
 * Messages are Midnight pills at the bottom center. They last 5 seconds, or,
 * when they offer an action, until the user moves on to another screen.
 */
export function MessagesProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [messages, setMessages] = useState<Message[]>([]);
  const next = useRef(1);
  const [shownPath, setShownPath] = useState(pathname);
  const path = useRef(pathname);
  useLayoutEffect(() => {
    path.current = pathname;
  }, [pathname]);

  const show = useCallback((message: MessageInput) => {
    const id = next.current++;
    setMessages((list) => [...list.slice(-2), { ...message, id, path: path.current }]);
  }, []);

  // A message with an action belongs to its screen, so it goes when the user moves on.
  if (pathname !== shownPath) {
    setShownPath(pathname);
    setMessages((list) => list.filter((m) => !m.action || m.path === pathname));
  }

  const remove = (id: number) => setMessages((list) => list.filter((m) => m.id !== id));
  const api = useMemo(() => ({ show }), [show]);

  return (
    <MessagesContext.Provider value={api}>
      <Toast.Provider label={t("messages.label")} duration={DURATION} swipeDirection="down">
        {children}
        {messages.map((message) => (
          <Toast.Root
            key={message.id}
            className={styles.message}
            duration={message.action ? Number.POSITIVE_INFINITY : DURATION}
            onOpenChange={(open) => {
              if (!open) remove(message.id);
            }}
          >
            <div role="status" className={styles.inner}>
              <Toast.Description className={styles.text}>{message.text}</Toast.Description>
              {message.action ? (
                <Toast.Action altText={message.action.label} asChild>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => {
                      message.action!.onClick();
                      remove(message.id);
                    }}
                  >
                    {message.action.label}
                  </button>
                </Toast.Action>
              ) : null}
            </div>
            <Toast.Close className={styles.close} aria-label={t("messages.close")}>
              <X aria-hidden="true" />
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport className={styles.viewport} label={t("messages.region")} />
      </Toast.Provider>
    </MessagesContext.Provider>
  );
}
