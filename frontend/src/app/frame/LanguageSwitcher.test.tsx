import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LANGUAGE_STORAGE_KEY, i18n, readStoredLanguage } from "@/shared/i18n";
import { mockApi } from "@/shared/test/mockApi";
import { render } from "@/shared/test/render";
import { AppShell } from "./AppShell";
import { LanguageSwitcher } from "./LanguageSwitcher";

function renderShell() {
  mockApi({ "GET /api/counts": { organizations: 1, contacts: 2, deals: 3, open_deals: 1 } });
  return render(<AppShell />);
}

describe("LanguageSwitcher", () => {
  it("starts in English", () => {
    renderShell();
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("radio", { name: "English" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("is labelled Language or Idioma, with English and Español", async () => {
    const { user } = renderShell();
    expect(screen.getByRole("radiogroup", { name: "Language" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "English" })).toHaveTextContent("EN");
    expect(screen.getByRole("radio", { name: "Español" })).toHaveTextContent("ES");
    expect(screen.getByRole("radio", { name: "Español" })).toHaveAttribute("lang", "es");

    await user.click(screen.getByRole("radio", { name: "Español" }));
    expect(screen.getByRole("radiogroup", { name: "Idioma" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "English" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Español" })).toHaveAttribute("aria-checked", "true");
  });

  it("changes the text and <html lang>", async () => {
    const { user } = renderShell();
    await user.click(screen.getByRole("radio", { name: "Español" }));
    expect(document.documentElement.lang).toBe("es-419");
    expect(screen.getByRole("link", { name: "Panel" })).toBeInTheDocument();
    expect(screen.getByText("Ventas")).toBeInTheDocument();
    expect(screen.getByText("Registros")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Saltar al contenido" })).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "English" }));
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByText("Sales")).toBeInTheDocument();
  });

  it("stores the choice, which comes back after a fresh render", async () => {
    const first = renderShell();
    await first.user.click(screen.getByRole("radio", { name: "Español" }));
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("es");
    first.unmount();

    // A fresh start reads the stored choice, as the app does on a refresh.
    expect(readStoredLanguage()).toBe("es");
    await i18n.changeLanguage(readStoredLanguage());
    renderShell();
    expect(screen.getByRole("radio", { name: "Español" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Ventas")).toBeInTheDocument();
  });

  it("works the same on the page background, under the sign-in panel", async () => {
    const { user } = render(<LanguageSwitcher surface="page" />, { signedIn: false });
    expect(screen.getByRole("radio", { name: "English" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("radio", { name: "Español" }));
    expect(screen.getByRole("radiogroup", { name: "Idioma" })).toBeInTheDocument();
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("es");
    expect(document.documentElement.lang).toBe("es-419");
  });
});
