import { useCallback, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { PageReadyContext } from "@/shared/lib/pageReady";
import { SideMenu } from "./SideMenu";
import { SkipLink } from "./SkipLink";
import styles from "./AppShell.module.css";

export const MENU_STORAGE_KEY = "accountable.menu";

function storedShrunk() {
  try {
    return localStorage.getItem(MENU_STORAGE_KEY) === "shrunk";
  } catch {
    return false;
  }
}

/** The frame around every screen: the skip link, the side menu and `main`. */
export function AppShell() {
  const [shrunk, setShrunk] = useState(storedShrunk);
  const [ready, setReadyState] = useState(false);
  const { pathname } = useLocation();
  const setReady = useCallback((value: boolean) => setReadyState(value), []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const toggle = () => {
    setShrunk((value) => {
      const next = !value;
      try {
        localStorage.setItem(MENU_STORAGE_KEY, next ? "shrunk" : "full");
      } catch {
        // The choice then lasts until a refresh.
      }
      return next;
    });
  };

  return (
    <div className={[styles.shell, shrunk ? styles.shrunk : ""].join(" ")}>
      <SkipLink />
      <SideMenu shrunk={shrunk} onToggle={toggle} />
      <main id="content" tabIndex={-1} className={styles.main} data-ready={ready ? "true" : "false"}>
        <PageReadyContext.Provider value={setReady}>
          <div className={styles.content}>
            <Outlet />
          </div>
        </PageReadyContext.Provider>
      </main>
    </div>
  );
}
