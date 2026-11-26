import type { Locator, Page } from "@playwright/test";

/**
 * Drags a card with the mouse in small steps, as dnd-kit needs: it starts a
 * drag only after 5 px, and works out the target as the pointer moves.
 * `where` is the part of the target the card is dropped on: the top of a card
 * puts it before that card, and the bottom after it.
 */
export async function dragCard(page: Page, card: Locator, target: Locator, where: "top" | "bottom" | "middle" = "top") {
  await card.scrollIntoViewIfNeeded();
  const from = (await card.boundingBox())!;
  const startX = from.x + from.width / 2;
  const startY = from.y + from.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 12, startY + 4, { steps: 4 });

  const to = (await target.boundingBox())!;
  const endX = to.x + to.width / 2;
  const endY = where === "top" ? to.y + 10 : where === "bottom" ? to.y + to.height - 10 : to.y + to.height / 2;
  await page.mouse.move(endX, endY, { steps: 25 });
  // Let the other cards make room, then settle on the spot.
  await page.waitForTimeout(150);
  await page.mouse.move(endX, endY + 1, { steps: 2 });
  await page.mouse.up();
}
