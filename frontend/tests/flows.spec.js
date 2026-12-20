import { test, expect } from "@playwright/test";
import path from "node:path";
const screenshots = path.resolve("..", "docs", "frontend-screenshots");
async function shot(page, name) {
  await page.screenshot({
    path: path.join(screenshots, name + ".png"),
    fullPage: true,
    animations: "disabled",
  });
}
async function login(page, username = "ana", password = "lozinka123") {
  await page.goto("/login");
  await page
    .getByLabel("Korisničko ime ili email", { exact: true })
    .fill(username);
  await page.getByLabel("Lozinka", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Prijavi se", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: new RegExp("Bok, " + username) }),
  ).toBeVisible();
}
test("login, home, QR, shop, account and mobile previews", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Lijepo te ponovno vidjeti." }),
  ).toBeVisible();
  await shot(page, "01-login");
  await page.getByRole("button", { name: "Pridruži se", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Početak jednog prijateljstva." }),
  ).toBeVisible();
  await shot(page, "02-registration");
  await login(page);
  await shot(page, "03-home");
  await page.getByRole("button", { name: "Zapleši s macom Mica" }).click();
  await expect(page.locator(".cat-button")).toHaveClass(/dancing/);
  await page.getByRole("button", { name: "Ugasi lampu" }).click();
  await expect(page.locator(".room")).not.toHaveClass(/lit/);
  await page.getByRole("button", { name: "Upali lampu" }).click();
  await page.getByRole("button", { name: "Moj QR kod", exact: true }).click();
  await expect(
    page.getByRole("img", { name: /QR kod za susret/ }),
  ).toBeVisible();
  await shot(page, "04-qr");
  await page.getByRole("button", { name: "Trgovina", exact: true }).click();
  await expect(page.locator(".shop-item")).toHaveCount(8);
  await shot(page, "05-shop");
  await page.getByRole("button", { name: "Moj račun", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tvoj račun." }),
  ).toBeVisible();
  await shot(page, "06-account");
  await page.getByRole("button", { name: "Moja maca", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Bok, ana" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "07-mobile-home");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("manual registration, rename, email login and logout", async ({
  page,
}) => {
  const username = "ui_" + Date.now();
  const email = username + "@example.com";
  await page.goto("/register");
  await page.getByLabel("Email adresa", { exact: true }).fill(email);
  await page.getByLabel("Korisničko ime", { exact: true }).fill(username);
  await page.getByLabel("Lozinka", { exact: true }).fill("Test-password-123");
  await page
    .getByLabel("Potvrdi lozinku", { exact: true })
    .fill("Test-password-123");
  await page.getByLabel("Kako se zove tvoja maca?").fill("Nala");
  await page.getByRole("button", { name: "Stvori moj račun" }).click();
  await expect(
    page.getByRole("heading", { name: "Bok, " + username }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Moj račun", exact: true }).click();
  const changed = username + "_new";
  await page.getByLabel("Korisničko ime", { exact: true }).fill(changed);
  await page.getByRole("button", { name: "Spremi ime" }).click();
  await expect(page.locator(".sidebar-bottom b")).toHaveText(changed);
  await page.getByRole("button", { name: "Odjavi se" }).click();
  await expect(
    page.getByRole("heading", { name: "Lijepo te ponovno vidjeti." }),
  ).toBeVisible();
  await page
    .getByLabel("Korisničko ime ili email", { exact: true })
    .fill(email);
  await page.getByLabel("Lozinka", { exact: true }).fill("Test-password-123");
  await page.getByRole("button", { name: "Prijavi se", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bok, " + changed }),
  ).toBeVisible();
});
test("guest QR confirmation produces notification; opening panel marks it read", async ({
  browser,
  page,
}) => {
  await login(page, "marko");
  const profile = await (await page.request.get("/api/users/me")).json();
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto("http://localhost:5173/scan/" + profile.qrCodeToken);
  await expect(
    guestPage.getByRole("button", { name: "Potvrdi kao gost" }),
  ).toBeVisible();
  await shot(guestPage, "08-guest-confirm");
  await guestPage.getByRole("button", { name: "Potvrdi kao gost" }).click();
  await expect(
    guestPage.getByRole("heading", { name: "Trenutak je zabilježen!" }),
  ).toBeVisible();
  await shot(guestPage, "09-guest-success");
  await expect(page.locator(".toast")).toHaveCount(1, { timeout: 10000 });
  await page
    .locator(".toast")
    .getByRole("button", { name: "Zatvori obavijest" })
    .click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/notifications/unread")).json())
          .length,
    )
    .toBe(1);
  await page.getByRole("button", { name: "Otvori obavijesti" }).click();
  await expect(page.locator(".notification-panel article")).toHaveCount(1);
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/notifications/unread")).json())
          .length,
    )
    .toBe(0);
  await shot(page, "10-notifications");
  await guest.close();
});
