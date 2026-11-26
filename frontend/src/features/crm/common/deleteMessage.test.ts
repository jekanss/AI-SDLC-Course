import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { deleteMessage, type DeleteTarget } from "./deleteMessage";

const en = i18n.getFixedT("en");
const es = i18n.getFixedT("es");

const organization = (contacts: number, deals: number): DeleteTarget => ({
  kind: "organization",
  name: "Northwind Labs",
  counts: { contacts, deals },
});
const contact = (activities: number, deals: number): DeleteTarget => ({
  kind: "contact",
  name: "Ana Ruiz",
  counts: { activities, deals },
});
const deal = (activities: number): DeleteTarget => ({ kind: "deal", name: "Q3 Renewal", counts: { activities } });

describe("deleteMessage", () => {
  it("names what an organization's delete keeps", () => {
    expect(deleteMessage(organization(4, 2), en)).toBe(
      "Delete Northwind Labs? Its 4 contacts and 2 deals will be kept, with no organization.",
    );
    expect(deleteMessage(organization(1, 1), en)).toBe(
      "Delete Northwind Labs? Its 1 contact and 1 deal will be kept, with no organization.",
    );
    expect(deleteMessage(organization(3, 0), en)).toBe(
      "Delete Northwind Labs? Its 3 contacts will be kept, with no organization.",
    );
    expect(deleteMessage(organization(0, 1), en)).toBe(
      "Delete Northwind Labs? Its 1 deal will be kept, with no organization.",
    );
    expect(deleteMessage(organization(0, 0), en)).toBe("Delete Northwind Labs?");

    expect(deleteMessage(organization(4, 2), es)).toBe(
      "¿Eliminar Northwind Labs? Se conservarán sus 4 contactos y sus 2 negocios, sin organización.",
    );
    expect(deleteMessage(organization(1, 0), es)).toBe(
      "¿Eliminar Northwind Labs? Se conservará su 1 contacto, sin organización.",
    );
    expect(deleteMessage(organization(1, 1), es)).toBe(
      "¿Eliminar Northwind Labs? Se conservarán su 1 contacto y su 1 negocio, sin organización.",
    );
    expect(deleteMessage(organization(0, 2), es)).toBe(
      "¿Eliminar Northwind Labs? Se conservarán sus 2 negocios, sin organización.",
    );
    expect(deleteMessage(organization(0, 0), es)).toBe("¿Eliminar Northwind Labs?");
  });

  it("names what a contact's delete removes and keeps", () => {
    expect(deleteMessage(contact(6, 2), en)).toBe(
      "Delete Ana Ruiz? This contact's 6 activities will be deleted. Their 2 deals will be kept, with no main contact.",
    );
    expect(deleteMessage(contact(1, 1), en)).toBe(
      "Delete Ana Ruiz? This contact's 1 activity will be deleted. Their 1 deal will be kept, with no main contact.",
    );
    expect(deleteMessage(contact(0, 2), en)).toBe("Delete Ana Ruiz? Their 2 deals will be kept, with no main contact.");
    expect(deleteMessage(contact(6, 0), en)).toBe("Delete Ana Ruiz? This contact's 6 activities will be deleted.");
    expect(deleteMessage(contact(0, 0), en)).toBe("Delete Ana Ruiz?");

    expect(deleteMessage(contact(6, 2), es)).toBe(
      "¿Eliminar Ana Ruiz? Se eliminarán las 6 actividades de este contacto. Se conservarán sus 2 negocios, sin contacto principal.",
    );
    expect(deleteMessage(contact(1, 1), es)).toBe(
      "¿Eliminar Ana Ruiz? Se eliminará 1 actividad de este contacto. Se conservará su 1 negocio, sin contacto principal.",
    );
    expect(deleteMessage(contact(0, 0), es)).toBe("¿Eliminar Ana Ruiz?");
  });

  it("names a deal's activities", () => {
    expect(deleteMessage(deal(5), en)).toBe("Delete Q3 Renewal? Its 5 activities will be deleted.");
    expect(deleteMessage(deal(1), en)).toBe("Delete Q3 Renewal? Its 1 activity will be deleted.");
    expect(deleteMessage(deal(0), en)).toBe("Delete Q3 Renewal?");

    // The pair from the spec's Writing table.
    expect(deleteMessage(deal(5), es)).toBe("¿Eliminar Q3 Renewal? Se eliminarán sus 5 actividades.");
    expect(deleteMessage(deal(1), es)).toBe("¿Eliminar Q3 Renewal? Se eliminará su 1 actividad.");
    expect(deleteMessage(deal(0), es)).toBe("¿Eliminar Q3 Renewal?");
  });

  it("asks about an activity by its type", () => {
    expect(deleteMessage({ kind: "activity", type: "call" }, en)).toBe("Delete this call?");
    expect(deleteMessage({ kind: "activity", type: "note" }, en)).toBe("Delete this note?");
    expect(deleteMessage({ kind: "activity", type: "email" }, en)).toBe("Delete this email?");
    expect(deleteMessage({ kind: "activity", type: "call" }, es)).toBe("¿Eliminar esta llamada?");
    expect(deleteMessage({ kind: "activity", type: "note" }, es)).toBe("¿Eliminar esta nota?");
    expect(deleteMessage({ kind: "activity", type: "email" }, es)).toBe("¿Eliminar este correo?");
  });

  it("uses Spanish's plural for large counts", () => {
    expect(deleteMessage(deal(1_000_000), es)).toBe("¿Eliminar Q3 Renewal? Se eliminarán sus 1000000 actividades.");
  });
});
