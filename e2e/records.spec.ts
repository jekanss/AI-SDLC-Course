import { spawnSync } from "node:child_process";
import type { Page } from "@playwright/test";
import { expect, setLanguage, test } from "./fixtures";
import { apiGet, apiStatus, money, number } from "./helpers/api";
import { LOCAL_SETTINGS } from "./helpers/auth";
import { READY } from "./helpers/routes";
import { E2E_DB_PATH, ROOT } from "./paths";

type Kind = {
  plural: "organizations" | "contacts" | "deals";
  title: string;
  one: string;
  columns: string[];
  /** The column whose cell a click opens the record from, which isn't a link. */
  plainColumn: number;
  defaultSort: string;
  /** Sortable columns, by their heading and their sort key. */
  sorts: [string, string][];
  fill: (page: Page, name: string) => Promise<void>;
  /** A name typed in a different case, to search with. */
  search: (name: string) => string;
};

const KINDS: Kind[] = [
  {
    plural: "organizations",
    title: "Organizations",
    one: "organization",
    columns: ["Name", "Industry", "Website", "Contacts", "Deals"],
    plainColumn: 1,
    defaultSort: "name",
    sorts: [
      ["Name", "name"],
      ["Industry", "industry"],
      ["Website", "website"],
      ["Contacts", "contacts"],
      ["Deals", "deals"],
    ],
    fill: async (page, name) => {
      await page.getByRole("textbox", { name: "Name" }).fill(name);
      await page.getByRole("textbox", { name: "Website" }).fill("zephyr-test.com");
      await page.getByRole("combobox", { name: "Industry" }).fill("Retail");
    },
    search: (name) => name.toUpperCase(),
  },
  {
    plural: "contacts",
    title: "Contacts",
    one: "contact",
    columns: ["Name", "Job title", "Organization", "Email", "Phone", "Status"],
    plainColumn: 1,
    defaultSort: "name",
    sorts: [
      ["Name", "name"],
      ["Job title", "job_title"],
      ["Organization", "organization"],
      ["Email", "email"],
      ["Phone", "phone"],
      ["Status", "status"],
    ],
    fill: async (page, name) => {
      await page.getByRole("textbox", { name: "Name" }).fill(name);
      await page.getByRole("textbox", { name: "Email" }).fill("zoe@example.com");
    },
    search: (name) => name.toLowerCase(),
  },
  {
    plural: "deals",
    title: "Deals",
    one: "deal",
    columns: ["Name", "Organization", "Main contact", "Stage", "Value", "Probability", "Close date"],
    plainColumn: 3,
    defaultSort: "close_date",
    sorts: [
      ["Name", "name"],
      ["Organization", "organization"],
      ["Main contact", "contact"],
      ["Stage", "stage"],
      ["Value", "value"],
      ["Probability", "probability"],
      ["Close date", "close_date"],
    ],
    fill: async (page, name) => {
      await page.getByRole("textbox", { name: "Name" }).fill(name);
      await page.getByRole("textbox", { name: "Value in USD" }).fill("12000");
      await page.getByRole("textbox", { name: "Close date" }).fill("12/20/2026");
    },
    search: (name) => name.toLowerCase(),
  },
];

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator(READY).waitFor();
}

function table(page: Page) {
  return page.getByRole("table");
}

/** The side menu's link, such as "Contacts, 150 records". */
function menuLink(page: Page, title: string) {
  return page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: new RegExp(`^${title}, `) });
}

async function menuCount(page: Page, title: string) {
  // The link's name is "Contacts, 150 records".
  const text = (await menuLink(page, title).textContent()) ?? "";
  return Number(text.match(/, ([\d,]+) /)![1].replace(/,/g, ""));
}

/** The sentence the delete confirmation gives, from the spec's delete table. */
function deleteSentence(kind: Kind, name: string, counts: Record<string, number>) {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const parts = [`Delete ${name}?`];
  if (kind.plural === "organizations") {
    const things = [
      counts.contacts ? plural(counts.contacts, "contact", "contacts") : null,
      counts.deals ? plural(counts.deals, "deal", "deals") : null,
    ].filter(Boolean);
    if (things.length) parts.push(`Its ${things.join(" and ")} will be kept, with no organization.`);
  } else if (kind.plural === "contacts") {
    if (counts.activities) parts.push(`This contact's ${plural(counts.activities, "activity", "activities")} will be deleted.`);
    if (counts.deals) parts.push(`Their ${plural(counts.deals, "deal", "deals")} will be kept, with no main contact.`);
  } else if (counts.activities) {
    parts.push(`Its ${plural(counts.activities, "activity", "activities")} will be deleted.`);
  }
  return parts.join(" ");
}

for (const kind of KINDS) {
  test.describe(kind.title, () => {
    test("has the columns from the spec", async ({ page }) => {
      await open(page, `/${kind.plural}`);
      const headings = await table(page).getByRole("columnheader").allInnerTexts();
      // The last column holds the Edit and Delete buttons, with a heading only screen readers read.
      expect(headings.map((text) => text.trim())).toEqual([...kind.columns, "Actions"]);
    });

    test("adds a record that appears in the table and on its page, and stays after a refresh", async ({ page }) => {
      await open(page, `/${kind.plural}`);
      const before = await menuCount(page, kind.title);
      const name = `Zephyr Test ${capital(kind.one)}`;

      await page.getByRole("button", { name: `New ${kind.one}` }).first().click();
      const dialog = page.getByRole("dialog", { name: `New ${kind.one}` });
      await kind.fill(page, name);
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole("status").filter({ hasText: `${capital(kind.one)} saved` }).first()).toBeVisible();
      await expect.poll(() => menuCount(page, kind.title)).toBe(before + 1);

      await page.getByRole("searchbox").fill(name);
      const link = table(page).getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      await link.click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      await page.reload();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    });

    test("opens a record from its row", async ({ page }) => {
      await open(page, `/${kind.plural}`);
      const row = table(page).getByRole("row").nth(1);
      const href = await row.getByRole("link").first().getAttribute("href");
      const name = await row.getByRole("link").first().innerText();
      await row.getByRole("cell").nth(kind.plainColumn).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    });

    test("finds a record on a later page, ignoring case", async ({ page, request }) => {
      const first = await apiGet(request, `/${kind.plural}`);
      const later = await apiGet(request, `/${kind.plural}?page=3`);
      // A name that isn't on page 1 too, since two deals can share a name.
      const target = later.items.find((item: any) => !first.items.some((other: any) => other.name === item.name));
      await open(page, `/${kind.plural}`);
      await expect(table(page).getByRole("link", { name: target.name, exact: true })).toHaveCount(0);
      await page.getByRole("searchbox").fill(kind.search(target.name));
      await expect(table(page).getByRole("link", { name: target.name, exact: true }).first()).toBeVisible();
      await expect(page).toHaveURL(/q=/);
    });

    test("sorts by each column both ways", async ({ page, request }) => {
      await open(page, `/${kind.plural}`);
      let current = kind.defaultSort;
      for (const [heading, key] of kind.sorts) {
        const header = table(page).getByRole("columnheader", { name: heading, exact: true });
        // A click on the column already sorted ascending reverses it.
        const order = key === current ? ["desc", "asc"] : ["asc", "desc"];
        current = key;
        for (const dir of order) {
          await header.getByRole("button").click();
          await expect(header).toHaveAttribute("aria-sort", dir === "asc" ? "ascending" : "descending");
          const expected = await apiGet(request, `/${kind.plural}?sort=${key}&dir=${dir}`);
          await expect(table(page).getByRole("row").nth(1).getByRole("link").first()).toHaveText(expected.items[0].name);
        }
      }
    });

    test("goes back to page 1 when sorting on page 2", async ({ page, request }) => {
      const { total } = await apiGet(request, `/${kind.plural}`);
      await open(page, `/${kind.plural}?page=2`);
      await expect(page.getByText(`26–${Math.min(50, total)} of ${number(total)}`)).toBeVisible();
      await table(page).getByRole("columnheader", { name: "Name", exact: true }).getByRole("button").click();
      await expect(page.getByText(`1–25 of ${number(total)}`)).toBeVisible();
      await expect(page).not.toHaveURL(/page=/);
    });

    test("pages with Next and Previous, and keeps its state through a refresh and Back", async ({ page, request }) => {
      const { total } = await apiGet(request, `/${kind.plural}`);
      await open(page, `/${kind.plural}`);
      await expect(page.getByText(`1–25 of ${number(total)}`)).toBeVisible();
      await expect(table(page).getByRole("row")).toHaveCount(26);
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.getByText(`26–${Math.min(50, total)} of ${number(total)}`)).toBeVisible();
      await page.getByRole("button", { name: "Previous" }).click();
      await expect(page.getByText(`1–25 of ${number(total)}`)).toBeVisible();

      // A search, a sort and a page, in the URL. The search needs more than one page of results.
      const searched = await apiGet(request, `/${kind.plural}?q=a`);
      if (searched.total > 25) {
        await page.getByRole("searchbox").fill("a");
        await expect(page).toHaveURL(/q=a/);
      }
      const name = table(page).getByRole("columnheader", { name: "Name", exact: true });
      await name.getByRole("button").click();
      await expect(name).toHaveAttribute("aria-sort", kind.defaultSort === "name" ? "descending" : "ascending");
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.getByText(/^26–/)).toBeVisible();
      const url = page.url();

      await page.reload();
      await page.locator(READY).waitFor();
      expect(page.url()).toBe(url);
      await expect(page.getByRole("searchbox")).toHaveValue(searched.total > 25 ? "a" : "");
      await expect(name).toHaveAttribute("aria-sort", kind.defaultSort === "name" ? "descending" : "ascending");
      await expect(page.getByText(/^26–/)).toBeVisible();

      await table(page).getByRole("row").nth(1).getByRole("link").first().click();
      await expect(page).not.toHaveURL(url);
      await page.goBack();
      await expect(page).toHaveURL(url);
      await expect(page.getByText(/^26–/)).toBeVisible();
    });

    test("keeps an edit after a refresh", async ({ page }) => {
      await open(page, `/${kind.plural}`);
      const row = table(page).getByRole("row").nth(1);
      const link = row.getByRole("link").first();
      const name = await link.innerText();
      const href = (await link.getAttribute("href"))!;
      await row.getByRole("button", { name: `Edit ${name}` }).click();
      const dialog = page.getByRole("dialog", { name: `Edit ${kind.one}` });
      await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue(name);
      await dialog.getByRole("textbox", { name: "Name" }).fill(`${name} Edited`);
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(page.getByRole("status").filter({ hasText: `${capital(kind.one)} saved` }).first()).toBeVisible();

      await open(page, href);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${name} Edited`);
      await page.reload();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${name} Edited`);
    });

    test("asks before deleting, with the counts, and keeps the delete after a refresh", async ({ page, request }) => {
      await open(page, `/${kind.plural}`);
      const before = await menuCount(page, kind.title);
      const row = table(page).getByRole("row").nth(1);
      const link = row.getByRole("link").first();
      const name = await link.innerText();
      const href = (await link.getAttribute("href"))!;
      const detail = await apiGet(request, href);

      await row.getByRole("button", { name: `Delete ${name}` }).click();
      const ask = page.getByRole("alertdialog", { name: `Delete ${kind.one}` });
      await expect(ask).toContainText(deleteSentence(kind, name, detail.counts));
      await ask.getByRole("button", { name: "Cancel" }).click();
      await expect(ask).toBeHidden();
      await expect(table(page).locator(`a[href="${href}"]`)).toHaveCount(1);

      await row.getByRole("button", { name: `Delete ${name}` }).click();
      await ask.getByRole("button", { name: "Delete" }).click();
      await expect(page.getByRole("status").filter({ hasText: `${capital(kind.one)} deleted` }).first()).toBeVisible();
      await expect(table(page).locator(`a[href="${href}"]`)).toHaveCount(0);
      await expect.poll(() => menuCount(page, kind.title)).toBe(before - 1);

      await page.reload();
      await page.locator(READY).waitFor();
      await expect(table(page).locator(`a[href="${href}"]`)).toHaveCount(0);
      expect(await apiStatus(request, href)).toBe(404);
    });
  });
}

test.describe("Contacts", () => {
  test("finds a name without its accents", async ({ page }) => {
    await open(page, "/contacts");
    await page.getByRole("searchbox", { name: "Search contacts" }).fill("alvaro pena");
    await expect(table(page).getByRole("link", { name: "Álvaro Peña", exact: true })).toBeVisible();
  });

  test("filters by status, with the right counts and rows", async ({ page, request }) => {
    const { status_counts: counts } = await apiGet(request, "/contacts");
    await open(page, "/contacts");
    const filter = page.getByRole("radiogroup", { name: "Status" });
    await expect(filter.getByRole("radio", { name: `All, ${counts.all}` })).toBeVisible();
    await expect(filter.getByRole("radio", { name: `Lead, ${counts.lead}` })).toBeVisible();
    await expect(filter.getByRole("radio", { name: `Qualified, ${counts.qualified}` })).toBeVisible();
    await expect(filter.getByRole("radio", { name: `Customer, ${counts.customer}` })).toBeVisible();

    await filter.getByRole("radio", { name: /^Customer/ }).click();
    await expect(page.getByText(`1–25 of ${counts.customer}`)).toBeVisible();
    const statuses = await table(page).getByRole("row").locator("td:nth-child(6)").allInnerTexts();
    expect(new Set(statuses.map((text) => text.trim()))).toEqual(new Set(["Customer"]));

    // The filter is in the URL too.
    await page.reload();
    await expect(filter.getByRole("radio", { name: /^Customer/ })).toHaveAttribute("aria-checked", "true");
  });
});

test.describe("Record pages", () => {
  test("an organization's page shows its linked records, and its website opens in a new tab", async ({ page, request }) => {
    const list = await apiGet(request, "/organizations?sort=contacts&dir=desc");
    const organization = await apiGet(request, `/organizations/${list.items[0].id}`);
    await open(page, `/organizations/${organization.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(organization.name);

    const contacts = page.getByRole("region", { name: "Contacts" });
    await expect(contacts.getByRole("link")).toHaveCount(organization.contacts.length);
    for (const contact of organization.contacts) {
      await expect(contacts.getByRole("link", { name: contact.name, exact: true })).toBeVisible();
    }
    const deals = page.getByRole("region", { name: "Deals" });
    await expect(deals.getByRole("row")).toHaveCount(organization.deals.length + 1);

    const website = page.getByRole("link", { name: new RegExp(organization.website.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
    await expect(website).toHaveAttribute("target", "_blank");
    await expect(website).toHaveAttribute("rel", /noopener/);
    await expect(website).toHaveAccessibleName(/opens in a new tab/);
  });

  test("the add buttons on an organization's page link the new record to it", async ({ page, request }) => {
    const { items } = await apiGet(request, "/organizations");
    const organization = items[0];
    await open(page, `/organizations/${organization.id}`);

    await page.getByRole("button", { name: "New contact" }).click();
    let dialog = page.getByRole("dialog", { name: "New contact" });
    await expect(dialog.getByRole("combobox", { name: "Organization" })).toHaveValue(organization.name);
    await dialog.getByRole("textbox", { name: "Name" }).fill("Zoe Linked");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link", { name: "Zoe Linked" })).toBeVisible();

    await page.getByRole("button", { name: "New deal" }).click();
    dialog = page.getByRole("dialog", { name: "New deal" });
    await expect(dialog.getByRole("combobox", { name: "Organization" })).toHaveValue(organization.name);
    await dialog.getByRole("textbox", { name: "Name" }).fill("Linked Deal");
    await dialog.getByRole("textbox", { name: "Value in USD" }).fill("5000");
    await dialog.getByRole("textbox", { name: "Close date" }).fill("12/20/2026");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: "Linked Deal" })).toBeVisible();
  });

  test("a contact's page shows its deals as main contact", async ({ page, request }) => {
    const { items } = await apiGet(request, "/deals?sort=contact");
    const withContact = items.find((deal: any) => deal.contact)!;
    const contact = await apiGet(request, `/contacts/${withContact.contact.id}`);
    await open(page, `/contacts/${contact.id}`);
    const deals = page.getByRole("region", { name: "Deals as main contact" });
    for (const deal of contact.deals) {
      await expect(deals.getByRole("link", { name: deal.name, exact: true }).first()).toBeVisible();
    }
  });

  test("a deal's page shows its expected revenue", async ({ page, request }) => {
    const { items } = await apiGet(request, "/deals?sort=value&dir=desc");
    const deal = await apiGet(request, `/deals/${items[0].id}`);
    await open(page, `/deals/${deal.id}`);
    const details = page.getByRole("region", { name: "Details" });
    await expect(details).toContainText(`Expected revenue${money(deal.expected_revenue)}`);
    await expect(details).toContainText(`Value in USD${money(deal.value)}`);
    await expect(details).toContainText(`Probability in %${deal.probability}%`);
  });
});

test.describe("Delete rules", () => {
  test("deleting an organization keeps its contacts and deals, with no organization", async ({ page, request }) => {
    const list = await apiGet(request, "/organizations?sort=deals&dir=desc");
    const organization = await apiGet(request, `/organizations/${list.items[0].id}`);
    const contact = organization.contacts[0];
    const deal = organization.deals[0];

    await open(page, `/organizations/${organization.id}`);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/organizations$/);

    const keptContact = await apiGet(request, `/contacts/${contact.id}`);
    expect(keptContact.organization).toBeNull();
    const keptDeal = await apiGet(request, `/deals/${deal.id}`);
    expect(keptDeal.organization).toBeNull();
    await open(page, `/deals/${deal.id}`);
    await expect(page.getByText("No organization")).toBeVisible();
  });

  test("deleting a contact deletes its activities and keeps its deals, with no main contact", async ({ page, request }) => {
    const { items } = await apiGet(request, "/deals?sort=contact");
    const contact = await apiGet(request, `/contacts/${items.find((deal: any) => deal.contact).contact.id}`);
    expect(contact.counts.deals).toBeGreaterThan(0);
    const timeline = await apiGet(request, `/contacts/${contact.id}/timeline`);
    const own = timeline.entries.filter((entry: any) => entry.kind === "activity" && entry.contact?.id === contact.id);

    await open(page, `/contacts/${contact.id}`);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/contacts$/);

    for (const deal of contact.deals) {
      expect((await apiGet(request, `/deals/${deal.id}`)).contact).toBeNull();
    }
    for (const activity of own) {
      expect((await request.patch(`/api/activities/${activity.id}`, { data: { done: false } })).status()).toBe(404);
    }
  });
});

test.describe("Deals", () => {
  test("shows a late deal's close date in dark Raspberry with a Late badge", async ({ page, request }) => {
    // The sample data has late deals: open, with a close date in the past.
    const { items } = await apiGet(request, "/deals?sort=stage");
    const lateDeal = items.find((deal: any) => deal.late);
    expect(lateDeal).toBeTruthy();
    await open(page, "/deals?sort=stage");
    const late = table(page).locator("tr", { has: page.locator(`a[href="/deals/${lateDeal.id}"]`) });
    await expect(late.getByText("Late", { exact: true })).toBeVisible();
    const date = late.locator("td").nth(6).locator(".num");
    await expect(date).toHaveCSS("color", "rgb(184, 29, 74)");
  });
});

test.describe("A form", () => {
  test("says an empty name is required", async ({ page }) => {
    await open(page, "/organizations");
    await page.getByRole("button", { name: "New organization" }).first().click();
    const dialog = page.getByRole("dialog", { name: "New organization" });
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription("This is required.");
    await expect(dialog.getByText("required", { exact: false }).first()).toBeVisible();
  });

  test.describe("a failed save", () => {
    test.use({ allowedErrors: [/status of 500/] });

    test("keeps what was typed", async ({ page }) => {
      await page.route("**/api/organizations", (route) =>
        route.request().method() === "POST"
          ? route.fulfill({ status: 500, contentType: "application/json", body: '{"error":{"code":"server_error","fields":{}}}' })
          : route.fallback(),
      );
      await open(page, "/organizations");
      await page.getByRole("button", { name: "New organization" }).first().click();
      const dialog = page.getByRole("dialog", { name: "New organization" });
      await dialog.getByRole("textbox", { name: "Name" }).fill("Will Not Save");
      await dialog.getByRole("textbox", { name: "Notes" }).fill("Some notes");
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(dialog.getByRole("alert")).toHaveText("Something went wrong on the server. Try again.");
      await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue("Will Not Save");
      await expect(dialog.getByRole("textbox", { name: "Notes" })).toHaveValue("Some notes");
      await expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled();
    });
  });
});

test("npm run seed brings back a deleted organization, and keeps the language", async ({ page, request }) => {
  const { items } = await apiGet(request, "/organizations");
  const organization = items[0];
  await open(page, `/organizations/${organization.id}`);
  await setLanguage(page, "es");
  await page.getByRole("button", { name: "Eliminar", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(table(page).getByRole("link", { name: organization.name, exact: true })).toHaveCount(0);

  // `--local`, and Supabase's settings set empty: the seed never asks, and never reaches Supabase.
  const result = spawnSync("npm", ["run", "seed", "--", "--local"], {
    cwd: ROOT,
    env: { ...process.env, ...LOCAL_SETTINGS, ACCOUNTABLE_DB_PATH: E2E_DB_PATH },
    encoding: "utf8",
    shell: true,
  });
  expect(result.status, result.stderr).toBe(0);

  await page.reload();
  await page.locator(READY).waitFor();
  await expect(table(page).getByRole("link", { name: organization.name, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Organizaciones");
});
