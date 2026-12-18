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

test("popular products expose a visible cart action on desktop and mobile", async ({ page }) => {
  await page.goto("/");
  const buttons = page.locator(".home-featured-top .cart-add-icon-btn");
  await expect(buttons.first()).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const button of await buttons.all()) {
      await expect(button.locator("svg.lucide-plus")).toBeVisible();
      await expect(button).toBeEnabled();
    }
  }
});

test("purchase panel keeps WhatsApp accessible without delivery details at narrow widths", async ({
  page,
}) => {
  await page.goto("/product/ceresit-2047476");
  const info = page.locator(".product-info");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(info.locator('a[href="/delivery"]')).toHaveCount(0);
    await expect(info.getByRole("link", { name: /WhatsApp/ })).toBeVisible();
    await expect(info.locator(".product-actions-row button")).toHaveCount(2);
    expect(await info.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(
      1,
    );
  }
});

test("mobile price stays clear of navigation and comparison when scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/product/ceresit-2047476");
  const price = page.locator(".product-detail header strong").first();
  const sticky = page.locator("[data-product-purchase]");
  await expect(price).toBeVisible();
  expect(
    await price.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(26);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => window.scrollTo({ top: 680, behavior: "instant" }));
    await expect(sticky).toBeVisible();
    await expect(sticky.locator("strong")).toHaveText(await price.innerText());
    await expect
      .poll(() =>
        sticky.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const top = Math.min(
            ...Array.from(
              document.querySelectorAll(".mobile-bottom-nav, .compare-bar"),
              (bar) => bar.getBoundingClientRect().top,
            ),
          );
          return (
            rect.bottom <= top &&
            rect.top > 0 &&
            rect.right <= innerWidth &&
            el.scrollWidth <= el.clientWidth
          );
        }),
      )
      .toBe(true);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(sticky).toBeHidden();
    if (width === 390) {
      await page.locator(".product-gallery-main .product-tool-btn").last().click();
      await expect(page.locator(".compare-bar")).toBeVisible();
    }
  }
});
