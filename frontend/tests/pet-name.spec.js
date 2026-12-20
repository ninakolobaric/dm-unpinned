import { test, expect } from "@playwright/test";
import path from "node:path";

// Focused UI tests: use the same profile contract for both account providers.
for (const provider of ["manual", "google"]) {
  test(`${provider}: pet name is editable independently and survives reload`, async ({
    page,
  }) => {
    let profile = {
      id: 501,
      username: "sasha_test",
      email: "sasha@example.com",
      petName: "Mica",
      cookies: 7,
      qrCodeToken: "sample-qr-token",
      qrScanUrl: "/scan/sample-qr-token",
      unreadNotificationsCount: 0,
      equippedDecorations: [],
      hasPassword: provider === "manual",
      googleLinked: provider === "google",
    };
    let writes = 0;
    await page.route("**/api/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname === "/api/users/me/pet" && request.method() === "PUT") {
        writes++;
        profile = {
          ...profile,
          petName: request.postDataJSON().petName.trim(),
        };
        return route.fulfill({ json: profile });
      }
      if (url.pathname === "/api/users/me")
        return route.fulfill({ json: profile });
      if (url.pathname === "/api/notifications/unread")
        return route.fulfill({ json: [] });
      if (url.pathname === "/api/auth/config")
        return route.fulfill({ json: { googleClientId: "" } });
      return route.fulfill({
        status: 404,
        json: { error: "Unexpected test request" },
      });
    });
    await page.goto("/settings");
    const field = page.getByLabel("Ime mace", { exact: true });
    await expect(field).toHaveValue("Mica");
    await expect(field).toHaveAttribute("maxlength", "50");
    await field.fill("  Luna  ");
    await page
      .getByRole("button", { name: "Spremi ime mace", exact: true })
      .click();
    await expect(field).toHaveValue("Luna");
    expect(writes).toBe(1);
    expect(profile.username).toBe("sasha_test");
    expect(profile.cookies).toBe(7);
    expect(profile.qrCodeToken).toBe("sample-qr-token");
    await field.fill("   ");
    await page
      .getByRole("button", { name: "Spremi ime mace", exact: true })
      .click();
    await expect(page.locator(".toast.error")).toContainText(
      "Ime mace mora imati od 1 do 50 znakova.",
    );
    expect(writes).toBe(1);
    await page.reload();
    await expect(page.getByLabel("Ime mace", { exact: true })).toHaveValue(
      "Luna",
    );
    if (provider === "google")
      await page.screenshot({
        path: path.resolve(
          "..",
          "docs",
          "frontend-screenshots",
          "11-pet-name.png",
        ),
        fullPage: true,
        animations: "disabled",
      });
    await page.getByRole("button", { name: "Moja maca", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Zapleši s macom Luna" }),
    ).toBeVisible();
  });
}
