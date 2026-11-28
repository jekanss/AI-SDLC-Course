// @vitest-environment node
/** The language files: the same keys in both, nothing empty, and the spec's wording. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "..");

type Tree = { [key: string]: string | Tree };

function namespaceFolders(): Record<string, string> {
  const folders: Record<string, string> = { common: join(SRC, "shared", "i18n") };
  const crm = join(SRC, "features", "crm");
  for (const part of readdirSync(crm)) {
    const folder = join(crm, part, "i18n");
    if (existsSync(folder)) folders[part === "common" ? "crm" : part] = folder;
  }
  return folders;
}

function load(folder: string, lang: "en" | "es"): Tree {
  const nested = join(folder, lang, "common.json");
  const flat = join(folder, `${lang}.json`);
  return JSON.parse(readFileSync(existsSync(nested) ? nested : flat, "utf8"));
}

function flatten(tree: Tree, prefix = ""): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((all, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? { ...all, [path]: value } : { ...all, ...flatten(value, path) };
  }, {});
}

const folders = namespaceFolders();
const files = Object.fromEntries(
  Object.entries(folders).map(([ns, folder]) => [
    ns,
    { en: flatten(load(folder, "en")), es: flatten(load(folder, "es")) },
  ]),
);
const all = (lang: "en" | "es") =>
  Object.fromEntries(
    Object.entries(files).flatMap(([ns, langs]) =>
      Object.entries(langs[lang]).map(([key, value]) => [`${ns}:${key}`, value]),
    ),
  );

describe("the language files", () => {
  it("cover every feature folder and the frame", () => {
    expect(Object.keys(folders).sort()).toEqual(
      ["activities", "common", "contacts", "crm", "dashboard", "deals", "organizations", "pipeline"].sort(),
    );
  });

  it.each(Object.keys(files))("%s has the same keys in English and Spanish", (ns) => {
    const { en, es } = files[ns];
    const withoutMany = (keys: string[]) => keys.filter((key) => !key.endsWith("_many"));
    expect(withoutMany(Object.keys(es)).sort()).toEqual(Object.keys(en).sort());
    // Spanish has a third plural form, `many`, wherever it has `other`.
    for (const key of Object.keys(es).filter((k) => k.endsWith("_other"))) {
      expect(es, `${ns}:${key}`).toHaveProperty([key.replace(/_other$/, "_many")]);
    }
    for (const key of Object.keys(es).filter((k) => k.endsWith("_many"))) {
      expect(es, `${ns}:${key}`).toHaveProperty([key.replace(/_many$/, "_other")]);
    }
  });

  it("have no empty value and no exclamation mark", () => {
    for (const lang of ["en", "es"] as const) {
      for (const [key, value] of Object.entries(all(lang))) {
        expect(value.trim(), `${lang} ${key}`).not.toBe("");
        expect(value, `${lang} ${key}`).not.toMatch(/[!¡]/);
      }
    }
  });

  it("name every stage, status, activity type and error code", () => {
    const en = files.common.en;
    for (const stage of ["new", "qualified", "proposal", "negotiation", "won", "lost"]) {
      expect(en).toHaveProperty([`stages.${stage}`]);
    }
    for (const status of ["lead", "qualified", "customer"]) expect(en).toHaveProperty([`statuses.${status}`]);
    for (const type of ["note", "call", "email"]) expect(en).toHaveProperty([`activityTypes.${type}`]);
    for (const code of ["validation", "not_found", "server_error", "method_not_allowed", "network", "invalid_host"]) {
      expect(en).toHaveProperty([`errors.${code}`]);
    }
    for (const code of [
      "required",
      "too_long",
      "invalid_email",
      "invalid_url",
      "out_of_range",
      "invalid_choice",
      "not_found",
      "invalid",
      "unknown_field",
    ]) {
      expect(en).toHaveProperty([`fieldErrors.${code}`]);
    }
  });

  it("hold the examples from the spec's Writing table, as pairs", () => {
    const en = all("en");
    const es = all("es");
    const pairs: [string, string][] = [
      ["Open pipeline", "Pipeline abierto"],
      ["Expected revenue", "Ingresos esperados"],
      ["Follow-ups", "Seguimientos"],
      ["Log activity", "Registrar actividad"],
      ["Late", "Atrasado"],
      ["Nothing due this week", "Nada pendiente esta semana"],
      ["Sales", "Ventas"],
      ["Records", "Registros"],
      ["Overdue", "Atrasados"],
      ["Coming up", "Próximos"],
    ];
    for (const [english, spanish] of pairs) {
      const keys = Object.keys(en).filter((key) => en[key] === english);
      expect(keys, `a key for "${english}"`).not.toEqual([]);
      expect(
        keys.some((key) => es[key] === spanish),
        `"${english}" and "${spanish}" under the same key (${keys.join(", ")})`,
      ).toBe(true);
    }
  });

  it("are all loaded by the app", () => {
    const app = readFileSync(join(SRC, "app", "i18n.ts"), "utf8");
    for (const ns of Object.keys(folders).filter((ns) => ns !== "common")) {
      expect(app, relative(SRC, folders[ns])).toMatch(new RegExp(`\\b${ns}\\b`));
    }
  });
});
