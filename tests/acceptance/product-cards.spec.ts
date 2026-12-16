import { expect, test } from "@playwright/test";

test("product cards update the cart quantity without leaving the catalog", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/catalog?q=" + encodeURIComponent("цемент"));
  const card = page.locator(".product-card:has(.product-card-action-bar)").first();
  const plus = card.locator(".cart-add-icon-btn");
  await plus.click();
  const qty = card.locator(".card-stepper span");
  await expect(qty).toBeVisible();
  const min = Number(await qty.textContent());
  await card.locator(".card-stepper button").last().click();
  await expect(qty).toHaveText(String(min * 2));
  await card.locator(".card-stepper button").first().click();
  await expect(qty).toHaveText(String(min));
  await card.locator(".card-stepper button").first().click();
  await expect(plus).toBeVisible();
});
