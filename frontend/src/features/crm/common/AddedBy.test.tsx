import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { render } from "@/shared/test/render";
import { AddedBy, localDay } from "./AddedBy";

const record = { created_at: "2026-11-03T12:00:00Z", created_by: { id: "u-ana", name: "Ana Ruiz" } };

describe("AddedBy", () => {
  it("says who added the record and on which day", () => {
    const { container } = render(<AddedBy record={record} />);
    expect(container).toHaveTextContent(/^Added by Ana Ruiz on Nov 3, 2026$/);
  });

  it("says it in Spanish, with the name left as it is", async () => {
    await i18n.changeLanguage("es");
    const { container } = render(<AddedBy record={record} />);
    expect(container).toHaveTextContent(/^Agregado por Ana Ruiz el 3 nov 2026$/);
  });

  it("marks the name so a browser's translator leaves it alone", () => {
    render(<AddedBy record={record} />);
    expect(screen.getByText("Ana Ruiz")).toHaveAttribute("translate", "no");
  });

  it("names the sample data's author", () => {
    const { container } = render(
      <AddedBy record={{ ...record, created_by: { id: "sample-data", name: "Sample data" } }} />,
    );
    expect(container).toHaveTextContent(/^Added by Sample data on Nov 3, 2026$/);
    expect(screen.getByText("Sample data")).toHaveAttribute("translate", "no");
  });

  it("reads the day on this computer's calendar", () => {
    // The tests run in New York: 2 a.m. in London on Nov 4 is still Nov 3 there.
    expect(localDay("2026-11-04T02:00:00Z")).toBe("2026-11-03");
    expect(localDay("2026-11-03T09:47:00-05:00")).toBe("2026-11-03");
  });
});
