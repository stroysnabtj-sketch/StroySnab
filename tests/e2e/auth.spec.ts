import { expect, test } from "@playwright/test";

test("terms are public and contain eight anchored sections", async ({ page }) => {
  await page.goto("/terms");
  await expect(
    page.getByRole("heading", { name: "Пользовательское соглашение", exact: true }),
  ).toBeVisible();
  await expect(page.locator("article h2")).toHaveCount(8);
  await expect(page.locator("#s8")).toBeVisible();
});

test("registration requires terms before requesting a contact code", async ({ page }) => {
  const suffix = Date.now().toString().slice(-7);
  await page.goto("/auth/register");
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.getByLabel("Имя и фамилия").fill("E2E Покупатель");
  await page.getByLabel("Телефон", { exact: true }).fill(`93${suffix}`);
  await page.getByRole("button", { name: "Получить код", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Примите условия");
  await expect(
    page.getByRole("link", { name: "политику конфиденциальности", exact: true }),
  ).toHaveAttribute("href", "/privacy");
});

test("login offers Apple and Google placeholders plus phone and email", async ({ page }, testInfo) => {
  await page.goto("/auth/login?next=%2Fcheckout");
  await expect(page.getByRole("heading", { name: "Вход в кабинет" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("login-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath("login-mobile.png") });
  await page.getByRole("button", { name: "Продолжить с Apple" }).click();
  await expect(page.getByRole("status")).toContainText("Вход через Apple пока недоступен");
  await page.getByRole("button", { name: "Продолжить с Google" }).click();
  await expect(page.getByRole("status")).toContainText("Вход через Google пока недоступен");
  await page.getByRole("link", { name: "Продолжить с телефоном" }).click();
  await expect(page.getByLabel("Телефон", { exact: true })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
  await page.getByRole("link", { name: "Войти по коду" }).click();
  await expect(page.getByLabel("Телефон", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Получить код" })).toBeVisible();
  await page.getByRole("link", { name: "Другой способ входа" }).click();
  await page.getByRole("link", { name: "Продолжить с почтой" }).click();
  await expect(page.getByLabel("E-mail", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Войти по коду" }).click();
  await expect(page.getByLabel("E-mail", { exact: true })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/checkout");
  await expect(page.getByText(/резервн|аутентификатор/i)).toHaveCount(0);
  await expect(page.getByText("Вход сохраняется на 30 дней.", { exact: true })).toHaveCount(0);
});

test("guest cannot enter admin", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/auth\/login/);
});
