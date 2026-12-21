import { test, expect, chromium } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import QRCode from "qrcode";

// Testovi mijenjaju podatke (demo računi, susreti): pokreni ih nad svježom testnom bazom.
const screenshots = path.resolve("..", "docs", "frontend-screenshots");
const shot = (page, name, options = {}) =>
  page.screenshot({
    path: path.join(screenshots, name + ".png"),
    animations: "disabled",
    ...options,
  });
const cat = (page) => page.locator(".cat").first();
const balance = (page) => page.locator(".balance b");

async function login(page, username = "ana", password = "lozinka123") {
  await page.goto("/login");
  await page
    .getByLabel("Korisničko ime ili email", { exact: true })
    .fill(username);
  await page.getByLabel("Lozinka", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Prijavi se", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bok, " + username }),
  ).toBeVisible();
}
async function register(page, name) {
  await page.goto("/register");
  await page
    .getByLabel("Email adresa", { exact: true })
    .fill(name + "@example.com");
  await page.getByLabel("Korisničko ime", { exact: true }).fill(name);
  await page.getByLabel("Lozinka", { exact: true }).fill("Test-password-123");
  await page
    .getByLabel("Potvrdi lozinku", { exact: true })
    .fill("Test-password-123");
  await page.getByLabel("Kako se zove tvoja maca?").fill("Nala");
  await page.getByLabel(/Znam da sudjelujem/).check();
  await page.getByRole("button", { name: "Napravi račun" }).click();
  await expect(
    page.getByRole("heading", { name: "Bok, " + name }),
  ).toBeVisible();
}
const profile = async (page) =>
  (await page.request.get("/api/users/me")).json();
/** Kod koji bi bio u QR slici; `short` = 120 s i potvrda druge osobe. */
const qrCode = async (page) => {
  const info = await (await page.request.get("/api/qr/info")).json();
  return { token: info.qrCodeToken, short: "remainingSeconds" in info };
};
const unread = async (page) =>
  (await (await page.request.get("/api/notifications/unread")).json()).length;

/** Video s QR kodom koji Chromium podmeće umjesto slike s kamere. */
function writeQrVideo(file, text) {
  const { modules } = QRCode.create(text);
  const size = 480,
    cell = Math.floor(340 / modules.size),
    start = Math.floor((size - cell * modules.size) / 2);
  const y = Buffer.alloc(size * size, 235);
  for (let r = 0; r < modules.size; r++)
    for (let c = 0; c < modules.size; c++)
      if (modules.get(r, c))
        for (let i = 0; i < cell; i++)
          y.fill(
            16,
            (start + r * cell + i) * size + start + c * cell,
            (start + r * cell + i) * size + start + (c + 1) * cell,
          );
  const frame = Buffer.concat([
    Buffer.from("FRAME\n"),
    y,
    Buffer.alloc((size * size) / 2, 128),
  ]);
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from(`YUV4MPEG2 W${size} H${size} F10:1 Ip A1:1 C420\n`),
      ...Array(10).fill(frame),
    ]),
  );
}

test("prijava, glavni ekran, QR, trgovina i račun", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Prijavi se" })).toBeVisible();
  await expect(
    page.getByText("Unpinned je studentski eksperiment"),
  ).toBeVisible();
  await shot(page, "01-login", { fullPage: true });
  await page.getByRole("button", { name: "Registriraj se" }).click();
  await expect(
    page.getByRole("heading", { name: "Napravi račun" }),
  ).toBeVisible();
  await shot(page, "02-registration", { fullPage: true });
  await page.getByRole("button", { name: "Pročitaj sve o podacima" }).click();
  await expect(page.getByRole("heading", { name: "Brisanje" })).toBeVisible();
  await shot(page, "12-info", { fullPage: true });

  await login(page);
  await shot(page, "03-home");
  await page.getByRole("button", { name: "Zapleši s macom Mica" }).click();
  await expect(page.locator(".cat-button")).toHaveClass(/dancing/);
  await expect(page.locator(".cat-button")).not.toHaveClass(/dancing/);
  await page.getByRole("button", { name: "Pokaži moj kod" }).click();
  await expect(
    page.getByRole("img", { name: /QR kod za susret/ }),
  ).toBeVisible();
  await shot(page, "04-qr");
  await page.getByRole("button", { name: "Trgovina", exact: true }).click();
  await expect(page.locator(".shop-item")).toHaveCount(8);
  await page
    .locator(".shop-item", { hasText: "Klupko vune" })
    .getByRole("button", { name: "Kupi" })
    .click();
  await expect(
    page.locator(".shop-item", { hasText: "Klupko vune" }),
  ).toContainText("Tvoje");
  await shot(page, "05-shop");
  await expect(
    page.getByRole("button", { name: /^Nedostaje 2 keksa$/ }),
  ).toHaveCount(2);
  await expect(page.getByText("Tepih sa šapicama")).toBeVisible();
  await expect(page.getByText("Mekani krevetić")).toBeVisible();
  await page.getByRole("button", { name: "Moj račun", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Moj račun" })).toBeVisible();
  await shot(page, "06-account");
  await page.getByRole("button", { name: "Moja maca", exact: true }).click();
  await expect(page.getByRole("img", { name: "Klupko vune" })).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const url of ["/", "/qr", "/shop", "/settings", "/info"]) {
      await page.goto(url);
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        `${url} na ${width}px`,
      ).toBe(true);
    }
  }
  await page.goto("/");
  await expect(page.locator(".room")).toBeVisible();
  await shot(page, "07-desktop-home");
  expect(errors).toEqual([]);
});

test("maca jede: otvori usta i zatvori oči, a stanje ostaje isto", async ({
  page,
}) => {
  await login(page);
  const before = await balance(page).textContent();
  await expect(cat(page)).toHaveAttribute("data-frame", "idle");
  await page.getByRole("button", { name: /Počasti macu/ }).click();
  await expect(cat(page)).toHaveAttribute("data-frame", "eat");
  await page.waitForTimeout(500);
  await page
    .locator(".room")
    .screenshot({ path: path.join(screenshots, "13-eating.png") });
  await expect(cat(page)).toHaveAttribute("data-frame", "chew");
  await expect(cat(page)).toHaveAttribute("data-frame", "idle", {
    timeout: 5000,
  });
  await expect(balance(page)).toHaveText(before);
  // Može ponovno, i bez animacija (pristupačnost).
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: /Počasti macu/ }).click();
  await expect(cat(page)).toHaveAttribute("data-frame", "eat");
  await expect(cat(page)).toHaveAttribute("data-frame", "idle");
});

test("svjetlo se gasi, maca zaspi i probudi se", async ({ page }) => {
  await login(page);
  await expect(page.locator(".room-window")).toBeVisible();
  await expect(page.locator(".plate")).toBeVisible();
  await page.getByRole("button", { name: "Ugasi svjetlo" }).click();
  await expect(cat(page)).toHaveAttribute("data-frame", "sleep");
  await expect(page.locator(".zzz img")).toHaveCount(3);
  await page.waitForTimeout(1500);
  await page
    .locator(".room")
    .screenshot({ path: path.join(screenshots, "16-sleeping.png") });
  await page.getByRole("button", { name: "Upali svjetlo" }).click();
  await expect(cat(page)).toHaveAttribute("data-frame", "idle");
  // Klik na usnulu macu budi je, a ponuđeni keks pojede uz upaljeno svjetlo.
  await page.getByRole("button", { name: "Ugasi svjetlo" }).click();
  await page.getByRole("button", { name: "Probudi macu Mica" }).click();
  await expect(cat(page)).toHaveAttribute("data-frame", "idle");
  await page.getByRole("button", { name: "Ugasi svjetlo" }).click();
  await page.getByRole("button", { name: /Počasti macu/ }).click();
  await expect(cat(page)).toHaveAttribute("data-frame", "eat");
  await expect(cat(page)).toHaveAttribute("data-frame", "idle");
  await expect(
    page.getByRole("button", { name: "Ugasi svjetlo" }),
  ).toBeVisible();
});

test("registracija traži potvrdu obavijesti; promjena imena, odjava i brisanje", async ({
  page,
}) => {
  const name = "ui_" + Date.now();
  await register(page, name);
  await page.getByRole("button", { name: "Moj račun", exact: true }).click();
  const changed = name + "_new";
  await page.getByLabel("Korisničko ime", { exact: true }).fill(changed);
  await page.getByRole("button", { name: "Spremi ime", exact: true }).click();
  await expect.poll(async () => (await profile(page)).username).toBe(changed);
  await page.getByRole("button", { name: "Odjavi me" }).click();
  await expect(page.getByRole("heading", { name: "Prijavi se" })).toBeVisible();

  await page
    .getByLabel("Korisničko ime ili email", { exact: true })
    .fill(name + "@example.com");
  await page.getByLabel("Lozinka", { exact: true }).fill("Test-password-123");
  await page.getByRole("button", { name: "Prijavi se", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bok, " + changed }),
  ).toBeVisible();

  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Moj račun", exact: true }).click();
  const field = page.getByLabel("Lozinka za potvrdu brisanja", { exact: true });
  await field.fill("pogresna-lozinka");
  await page.getByRole("button", { name: "Obriši moj račun" }).click();
  await expect(page.locator(".toast.error")).toContainText("nije obrisan");
  await field.fill("Test-password-123");
  await page.getByRole("button", { name: "Obriši moj račun" }).click();
  await expect(page.getByRole("heading", { name: "Prijavi se" })).toBeVisible();
  expect((await page.request.get("/api/users/me")).status()).toBe(401);
});

test("gost potvrdi susret, vlasnikova maca pojede keks i stanje poraste", async ({
  browser,
  page,
}) => {
  await login(page, "marko");
  const { cookies } = await profile(page);
  const { token: qrCodeToken } = await qrCode(page);
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto("/scan/" + qrCodeToken);
  await expect(
    guestPage.getByRole("button", { name: "Potvrdi kao gost" }),
  ).toBeVisible();
  await shot(guestPage, "08-guest-confirm");
  await guestPage.getByRole("button", { name: "Potvrdi kao gost" }).click();
  await expect(
    guestPage.getByRole("heading", { name: "Susret je potvrđen!" }),
  ).toBeVisible();
  await expect(cat(guestPage)).toHaveAttribute("data-frame", "eat");
  await expect(cat(guestPage)).toHaveAttribute("data-frame", "idle", {
    timeout: 5000,
  });
  await shot(guestPage, "09-guest-success");
  await guest.close();

  await expect(cat(page)).toHaveAttribute("data-frame", "eat", {
    timeout: 10000,
  });
  await expect(balance(page)).toHaveText(String(cookies));
  await expect(balance(page)).toHaveText(String(cookies + 1));
  await expect(page.locator(".toast")).toHaveCount(1);
  await page
    .locator(".toast")
    .getByRole("button", { name: "Zatvori obavijest" })
    .click();
  expect(await unread(page)).toBe(1);
  // Nakon osvježavanja ista nagrada se ne jede ponovno.
  await page.reload();
  await expect(page.locator(".toast")).toHaveCount(1);
  await expect(cat(page)).toHaveAttribute("data-frame", "idle");
  await page.getByRole("button", { name: "Otvori obavijesti" }).click();
  await expect(page.locator(".notification-panel article")).toHaveCount(1);
  await expect.poll(() => unread(page)).toBe(0);
  await shot(page, "10-notifications");
});

test("skeniranje kamerom: oba korisnika dobivaju po 3 keksa", async ({
  page,
  baseURL,
}, info) => {
  const stamp = Date.now();
  await register(page, "vlasnik_" + stamp);
  const owner = await qrCode(page);
  // Chromium ne otvara video čija putanja sadrži hrvatska slova iz naziva testa.
  const video = path.join(os.tmpdir(), `unpinned-qr-${stamp}.y4m`);
  writeQrVideo(video, "http://localhost:5173/scan/" + owner.token);

  const options = info.project.use.launchOptions;
  const camera = await chromium.launch({
    ...options,
    args: [
      ...(options.args || []),
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--use-file-for-fake-video-capture=" + video,
    ],
  });
  try {
    const friend = await (
      await camera.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      })
    ).newPage();
    await register(friend, "gost_" + stamp);
    await friend
      .getByRole("button", { name: "Skeniraj prijateljev kod" })
      .click();
    await expect(
      friend.getByRole("heading", { name: /Družiš se s: vlasnik_/ }),
    ).toBeVisible({ timeout: 15000 });
    await friend.getByRole("button", { name: "Da, družimo se" }).click();
    if (owner.short) {
      // Prije potvrde druge osobe nitko ne dobiva kekse.
      await expect(
        friend.getByRole("heading", { name: "Još samo potvrda" }),
      ).toBeVisible();
      await shot(friend, "17-waiting");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText("gost_" + stamp);
      await shot(page, "18-owner-confirm");
      expect((await profile(friend)).cookies).toBe(0);
      expect((await profile(page)).cookies).toBe(0);
      await dialog.getByRole("button", { name: "Da, družimo se" }).click();
      await expect(dialog).toBeHidden();
    }
    await expect(
      friend.getByRole("heading", { name: "Susret je potvrđen!" }),
    ).toBeVisible();
    await expect(friend.locator(".scan-reward b")).toHaveText("1");
    await shot(friend, "14-scan-success");
    await expect(friend.locator(".scan-reward b")).toHaveText("3", {
      timeout: 10000,
    });
    expect((await profile(friend)).cookies).toBe(3);
    await friend.getByRole("button", { name: "Natrag mojoj maci" }).click();
    await expect(balance(friend)).toHaveText("3");

    // Isti par odmah ponovno: poslužitelj odbija.
    if (owner.short) {
      await friend.goto("/scan/" + owner.token);
      await expect(friend.getByRole("alert")).toContainText("iskorišten");
      await expect(
        friend.getByRole("button", { name: "Skeniraj novi kod" }),
      ).toBeVisible();
    }
    await friend.goto("/scan/" + (await qrCode(page)).token);
    await friend.getByRole("button", { name: "Da, družimo se" }).click();
    await expect(friend.getByRole("alert")).toContainText("120 minuta");
  } finally {
    await camera.close();
    fs.rmSync(video, { force: true });
  }
  await expect(balance(page)).toHaveText("3", { timeout: 20000 });
  expect((await profile(page)).cookies).toBe(3);
});

test("bez kamere ostaje poveznica, a strani QR kod se odbija", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("", "NotAllowedError"));
  });
  await login(page);
  await page.goto("/qr?skeniraj");
  await expect(page.getByRole("alert")).toContainText("Kamera je blokirana");
  const field = page.getByLabel("Ili zalijepi prijateljevu poveznicu");
  await field.fill("https://example.com/login");
  await page.getByRole("button", { name: "Otvori susret" }).click();
  await expect(page.locator(".toast.error")).toContainText("/scan/");
  await field.fill("https://example.com/scan/nepostojeci-kod");
  await page.getByRole("button", { name: "Otvori susret" }).click();
  await expect(page).toHaveURL(/localhost:5173\/scan\/nepostojeci-kod$/);
  await expect(page.getByRole("alert")).toContainText("QR kod nije");
});

test("kratkotrajni kod: odbrojavanje, novi kod, odbijanje i odlazak s čekanja", async ({
  browser,
  baseURL,
  page,
}) => {
  const stamp = Date.now();
  await register(page, "prva_" + stamp);
  const first = await qrCode(page);
  test.skip(!first.short, "Backend nema kratkotrajne kodove.");
  await page.getByRole("button", { name: "Pokaži moj kod" }).click();
  await expect(page.getByText(/Kod vrijedi još 1:\d\d/)).toBeVisible();
  await page.getByRole("button", { name: "Novi kod" }).click();
  await expect
    .poll(async () => (await qrCode(page)).token)
    .not.toBe(first.token);
  const second = await qrCode(page);
  await expect(page.getByLabel("Poveznica za susret")).toHaveValue(
    new RegExp(second.token),
  );

  const friend = await (
    await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } })
  ).newPage();
  await register(friend, "druga_" + stamp);
  await friend.goto("/scan/" + first.token);
  await expect(friend.getByRole("alert")).toContainText("istekao");

  await friend.goto("/scan/" + second.token);
  await friend.getByRole("button", { name: "Da, družimo se" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Ne, odbij" })
    .click();
  await expect(friend.getByRole("alert")).toContainText("nije potvrdila");
  expect((await profile(friend)).cookies).toBe(0);

  // Tko ne čeka na ekranu, nagradu vidi na glavnom ekranu.
  await friend.goto("/scan/" + (await qrCode(page)).token);
  await friend.getByRole("button", { name: "Da, družimo se" }).click();
  await friend.getByRole("button", { name: /Ne čekaj/ }).click();
  await expect(balance(friend)).toHaveText("0");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Da, družimo se" })
    .click();
  await expect(cat(friend)).toHaveAttribute("data-frame", "eat", {
    timeout: 10000,
  });
  await expect(balance(friend)).toHaveText("3", { timeout: 12000 });

  // Istek koda, bez čekanja dvije minute.
  await page.clock.install();
  await page.goto("/qr");
  await expect(page.getByText(/Kod vrijedi još/)).toBeVisible();
  await page.clock.fastForward(125000);
  await expect(page.getByText("Ovaj kod je istekao.")).toBeVisible();
  await expect(page.getByRole("img", { name: /QR kod za susret/ })).toHaveCount(
    0,
  );
});
