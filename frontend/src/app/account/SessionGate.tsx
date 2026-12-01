import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { clearOnSignOut } from "@/shared/api/queryClient";
import { useSession } from "@/shared/auth/session";
import { SignInScreen } from "./SignInScreen";

/**
 * The app while signed in, or the sign-in screen in its place. The address stays
 * as it was, so signing in shows the page that was asked for, with its search,
 * sort, page and filter. Ending the session empties the cache.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const client = useQueryClient();
  useEffect(() => clearOnSignOut(client), [client]);
  return session ? children : <SignInScreen />;
}
