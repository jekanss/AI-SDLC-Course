import { SessionGate } from "./account/SessionGate";
import { Providers } from "./providers";
import { AppRoutes } from "./routes";

export function App() {
  return (
    <Providers>
      <SessionGate>
        <AppRoutes />
      </SessionGate>
    </Providers>
  );
}
