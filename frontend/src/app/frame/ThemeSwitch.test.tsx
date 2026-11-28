import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { render } from "@/shared/test/render";
import { THEME_STORAGE_KEY } from "@/shared/theme";
import { ThemeSwitch } from "./ThemeSwitch";

const icon = (button: HTMLElement) => button.querySelector("svg")?.getAttribute("data-icon");

describe("ThemeSwitch", () => {
  it("is named Dark mode, and Modo oscuro in Spanish", async () => {
    render(<ThemeSwitch />);
    expect(screen.getByRole("button", { name: "Dark mode" })).toBeInTheDocument();
    await i18n.changeLanguage("es");
    expect(await screen.findByRole("button", { name: "Modo oscuro" })).toBeInTheDocument();
  });

  it("shows its name as a tooltip", async () => {
    const { user } = render(<ThemeSwitch />);
    await user.hover(screen.getByRole("button", { name: "Dark mode" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Dark mode");
  });

  it("is not pressed and shows a moon in light mode, then is pressed and shows a sun after a click", async () => {
    const { user } = render(<ThemeSwitch />);
    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(icon(button)).toBe("moon");

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(icon(button)).toBe("sun");
  });

  it("switches the mode both ways, and stores it", async () => {
    const { user } = render(<ThemeSwitch />);
    const button = screen.getByRole("button", { name: "Dark mode" });
    await user.click(button);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(button);
    expect(document.documentElement).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("starts pressed when the page is already dark, as after a refresh", () => {
    document.documentElement.dataset.theme = "dark";
    render(<ThemeSwitch />);
    expect(screen.getByRole("button", { name: "Dark mode" })).toHaveAttribute("aria-pressed", "true");
  });
});
