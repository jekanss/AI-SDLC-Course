import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { endSession, sessionState, startSession } from "@/shared/auth/session";
import { mockApi } from "@/shared/test/mockApi";
import { TEST_SESSION, render } from "@/shared/test/render";
import { SignInScreen } from "./SignInScreen";

const signedIn = { access_token: "local-token", expires_at: 4_102_444_800 };
const wrong = { status: 401, body: { error: { code: "invalid_credentials", fields: {} } } };

function renderScreen(routes: Record<string, unknown> = {}) {
  const api = mockApi(routes);
  return { api, ...render(<SignInScreen />, { signedIn: false }) };
}

async function fillIn(user: ReturnType<typeof renderScreen>["user"], password = "accountable-local") {
  await user.click(screen.getByLabelText(/^Email/));
  await user.paste("sam@example.com");
  await user.click(screen.getByLabelText(/^Password/));
  await user.paste(password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("the sign-in screen", () => {
  it("shows the wordmark, the fields, the button and the note, in a main with its own h1 and title", () => {
    renderScreen();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByText("Accountable")).toBeInTheDocument();
    expect(screen.getByText("Sales, kept in order")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^Email/ })).toHaveAttribute("type", "email");
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(screen.getByText("No account? Ask the person who runs Accountable to add you.")).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Language" })).toBeInTheDocument();
    expect(document.title).toBe("Sign in · Accountable");
  });

  it("says when a field is empty, or the email doesn't look like one, and sends nothing", async () => {
    const { user, api } = renderScreen();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getAllByText("This is required.")).toHaveLength(2);

    await user.click(screen.getByLabelText(/^Email/));
    await user.paste("sam");
    await user.tab();
    expect(await screen.findByText("This doesn't look like an email address.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("signs in, starting the session", async () => {
    const { user, api } = renderScreen({ "POST /api/auth/local": signedIn });
    await fillIn(user);
    await vi.waitFor(() => expect(sessionState().session?.accessToken).toBe("local-token"));
    expect(api.callsTo("POST /api/auth/local")[0].body).toEqual({
      email: "sam@example.com",
      password: "accountable-local",
    });
  });

  it("says the email or password is wrong, and empties and focuses the password", async () => {
    const { user } = renderScreen({ "POST /api/auth/local": wrong });
    await fillIn(user, "guess");
    expect(await screen.findByRole("alert")).toHaveTextContent("The email or password is wrong.");
    expect(screen.getByLabelText(/^Password/)).toHaveValue("");
    expect(screen.getByLabelText(/^Password/)).toHaveFocus();
    expect(screen.getByLabelText(/^Email/)).toHaveValue("sam@example.com");
    expect(sessionState().session).toBeNull();
  });

  it("says when the sign-in service can't be reached", async () => {
    const { user } = renderScreen({
      "POST /api/auth/local": () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await fillIn(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Can't reach the sign-in service. Check your connection and try again.",
    );
    expect(screen.getByLabelText(/^Password/)).toHaveValue("accountable-local");
  });

  it("disables the button while signing in", async () => {
    let answer: (value: unknown) => void = () => undefined;
    const { user } = renderScreen({ "POST /api/auth/local": () => new Promise((resolve) => (answer = resolve)) });
    await fillIn(user);
    expect(await screen.findByRole("button", { name: "Signing in…" })).toBeDisabled();
    answer(signedIn);
    await vi.waitFor(() => expect(sessionState().session).not.toBeNull());
  });

  it("says the session ended, when it did", () => {
    startSession(TEST_SESSION);
    endSession();
    renderScreen();
    expect(screen.getByRole("status")).toHaveTextContent("Your session ended. Sign in again.");
  });

  it("is in Spanish once Español is chosen under the panel", async () => {
    const { user } = renderScreen();
    await user.click(screen.getByRole("radio", { name: "Español" }));
    expect(screen.getByRole("heading", { level: 1, name: "Iniciar sesión" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Correo/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Contraseña/)).toBeInTheDocument();
    expect(document.title).toBe("Iniciar sesión · Accountable");
  });
});
