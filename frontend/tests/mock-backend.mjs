/*
 * Zamjenski backend u memoriji za rad na sučelju bez Jave i Mavena: `npm run mock`.
 * Vraća iste putanje, polja i poruke kao Spring Boot aplikacija. NIJE za produkciju:
 * nema hashiranja lozinki ni provjere izvora. Ne zamjenjuje test sa stvarnim backendom.
 *
 * QR kodovi: zadano vrijede 120 s i vlasnik potvrđuje susret (grana backend, qr_challenges).
 *   $env:MOCK_QR = "stari"        trajni kod i nagrada odmah, kao sadašnji main
 *   $env:MOCK_QR_SECONDS = "10"   kraće trajanje koda
 */
import http from "node:http";
import { randomUUID } from "node:crypto";
import QRCode from "qrcode";

const PORT = Number(process.env.PORT) || 8080;
const ITEMS = [
  [
    "MILK_BOWL",
    "Zdjelica s mlijekom",
    "Topla keramička zdjelica za tvoju mačku.",
    2,
  ],
  [
    "YARN_BALL",
    "Klupko vune",
    "Šareno klupko za bezbrižnu igru nakon druženja.",
    3,
  ],
  [
    "POTTED_PLANT",
    "Biljka u tegli",
    "Zelena sobna biljka koja osvježava prostor.",
    4,
  ],
  ["PAW_RUG", "Tepih sa šapicama", "Mekani tepih ispod mačke.", 4],
  [
    "SCRATCHING_POST",
    "Grebalica",
    "Visoka drvena grebalica za oštrenje kandži.",
    5,
  ],
  ["COZY_BED", "Mekani krevetić", "Udoban jastuk za popodnevno drijemanje.", 6],
  [
    "WARM_LAMP",
    "Podna lampa",
    "Ugodno ambijentalno svjetlo za večernju atmosferu.",
    8,
  ],
  [
    "CAT_ARMCHAIR",
    "Kraljevska fotelja",
    "Plišana fotelja za najveću uživanciju.",
    10,
  ],
].map(([code, name, description, priceCookies], i) => ({
  id: i + 1,
  code,
  name,
  description,
  priceCookies,
}));
const SHORT_CODES = process.env.MOCK_QR !== "stari";
const CODE_SECONDS = Number(process.env.MOCK_QR_SECONDS) || 120;
const challenges = []; // { id, token, owner, expires, status, scanner }
let nextId = 1;
const users = [],
  sessions = new Map(),
  scans = [],
  notifications = [];
function addUser(username, email, password, petName, cookies = 0) {
  const user = {
    id: nextId++,
    username: username.toLowerCase(),
    email: email.toLowerCase(),
    password,
    petName: petName?.trim() || "Mica",
    cookies,
    token: randomUUID(),
    owned: new Map(),
  };
  users.push(user);
  return user;
}
addUser("ana", "ana@example.com", "lozinka123", "Mica", 5);
addUser("marko", "marko@example.com", "lozinka123", "Buco", 3);

const fail = (status, error) => Object.assign(new Error(error), { status });
const item = (u, i) => ({
  ...i,
  owned: !!u?.owned.has(i.id),
  equipped: !!u?.owned.get(i.id),
});
const unread = (u) => notifications.filter((n) => n.userId === u.id && !n.read);
const profile = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  petName: u.petName,
  cookies: u.cookies,
  qrCodeToken: u.token,
  qrScanUrl: "http://localhost:5173/scan/" + u.token,
  unreadNotificationsCount: unread(u).length,
  hasPassword: true,
  googleLinked: false,
  equippedDecorations: ITEMS.map((i) => item(u, i)).filter((i) => i.equipped),
});
function notify(u, type, message, pointsDelta) {
  notifications.unshift({
    id: nextId++,
    userId: u.id,
    type,
    message,
    pointsDelta,
    read: false,
    createdAt: new Date().toISOString().slice(0, 19),
  });
}
function newCode(owner) {
  for (const c of challenges)
    if (c.owner === owner && c.status === "ACTIVE") c.status = "EXPIRED";
  const c = {
    id: nextId++,
    token: randomUUID(),
    owner,
    expires: Date.now() + CODE_SECONDS * 1000,
    status: "ACTIVE",
  };
  challenges.push(c);
  return c;
}
function currentCode(owner) {
  if (!SHORT_CODES) return { token: owner.token };
  return (
    challenges.find(
      (c) =>
        c.owner === owner && c.status === "ACTIVE" && c.expires > Date.now(),
    ) || newCode(owner)
  );
}
const codeInfo = (c) => ({
  qrCodeToken: c.token,
  scanUrl: "http://localhost:5173/scan/" + c.token,
  qrImageEndpoint: "/api/qr/image",
  ...(c.expires && {
    expiresAt: new Date(c.expires).toISOString(),
    remainingSeconds: Math.max(0, Math.floor((c.expires - Date.now()) / 1000)),
  }),
});
function openCode(token) {
  const c = challenges.find((x) => x.token === token);
  if (!c) throw fail(404, "QR kod nije pronađen ili više nije važeći.");
  if (c.status !== "ACTIVE" || c.expires < Date.now())
    throw fail(410, "Ovaj QR kod je istekao ili je već iskorišten.");
  return c;
}
function checkCooldown(owner, scanner) {
  const pair = [owner.id, scanner.id].sort().join();
  if (scans.some((s) => s.pair === pair && Date.now() - s.at < 7200000))
    throw fail(
      429,
      "Vas dvoje ste već nedavno zabilježili druženje! Pokušajte ponovno za 120 minuta.",
    );
}
function scan(owner, scanner, device) {
  if (owner === scanner) throw fail(400, "Ne možeš skenirati vlastiti QR kod!");
  const pair = [owner.id, scanner?.id ?? device].sort().join();
  const limit = scanner ? 120 : 60;
  if (scans.some((s) => s.pair === pair && Date.now() - s.at < limit * 60000))
    throw fail(
      429,
      scanner
        ? "Vas dvoje ste već nedavno zabilježili druženje! Pokušajte ponovno za 120 minuta."
        : "Već si nedavno skenirao ovaj QR kod. Hvala na druženju!",
    );
  scans.push({ pair, at: Date.now() });
  const points = scanner ? 3 : 1;
  owner.cookies += points;
  notify(
    owner,
    "QR_SCANNED_OWNER",
    scanner
      ? `Prijatelj ${scanner.username} je skenirao tvoj QR kod! Tvoja mačka ${owner.petName} je dobila +3 keksa!`
      : `Prijatelj uživo je skenirao tvoj QR kod! Tvoja mačka ${owner.petName} je osvojila +1 keks!`,
    points,
  );
  if (scanner) {
    scanner.cookies += points;
    notify(
      scanner,
      "QR_SCANNED_SCANNER",
      `Uspješno si skenirao QR kod korisnika ${owner.username}!`,
      points,
    );
  }
  return {
    scanType: scanner ? "REGISTERED_1ON1" : "GUEST",
    ownerUsername: owner.username,
    ownerPetName: owner.petName,
    ownerPointsAwarded: points,
    scannerPointsAwarded: scanner ? points : 0,
    scannerNewBalance: scanner ? scanner.cookies : null,
    message: "Hvala na druženju!",
  };
}

async function handle(method, path, body, session) {
  const me = sessions.get(session);
  const need = () => {
    if (!me) throw fail(401, "Potrebna je prijava.");
    return me;
  };
  const signIn = (user) => {
    const token = randomUUID();
    sessions.set(token, user);
    return { cookie: token, json: { token, user: profile(user) } };
  };
  const key = `${method} ${path}`;
  let m;
  if (key === "GET /auth/config") return { json: { googleClientId: "" } };
  if (key === "POST /auth/login") {
    const id = body.usernameOrEmail?.trim().toLowerCase();
    const u = users.find((x) => x.username === id || x.email === id);
    if (!u || u.password !== body.password)
      throw fail(401, "Pogrešno korisničko ime/email ili lozinka.");
    return signIn(u);
  }
  if (key === "POST /auth/register") {
    if (users.some((u) => u.username === body.username.toLowerCase()))
      throw fail(409, "Korisničko ime je već zauzeto.");
    if (users.some((u) => u.email === body.email.toLowerCase()))
      throw fail(409, "Email adresa je već registrirana.");
    return {
      status: 201,
      ...signIn(
        addUser(body.username, body.email, body.password, body.petName),
      ),
    };
  }
  if (key === "POST /auth/logout") {
    sessions.delete(session);
    return { cookie: "", json: { message: "Odjavljeni ste." } };
  }
  if (key === "POST /auth/delete-account") {
    const u = need();
    if (u.password !== body.confirmation)
      throw fail(401, "Lozinka nije ispravna. Račun nije obrisan.");
    users.splice(users.indexOf(u), 1);
    for (const [t, owner] of sessions) if (owner === u) sessions.delete(t);
    return { cookie: "", json: { message: "Račun je obrisan." } };
  }
  if (key === "PUT /auth/username") {
    need().username = body.username.toLowerCase();
    return { json: profile(me) };
  }
  if (key === "POST /auth/password") {
    if (need().password !== body.currentPassword)
      throw fail(401, "Trenutačna lozinka nije ispravna.");
    me.password = body.newPassword;
    return signIn(me);
  }
  if (key === "GET /users/me") return { json: profile(need()) };
  if (key === "PUT /users/me/pet") {
    need().petName = body.petName.trim();
    return { json: profile(me) };
  }
  if (key === "GET /qr/image") {
    return {
      png: await QRCode.toBuffer(codeInfo(currentCode(need())).scanUrl, {
        width: 300,
      }),
    };
  }
  if (key === "GET /qr/info") return { json: codeInfo(currentCode(need())) };
  if (SHORT_CODES) {
    if (key === "POST /qr/regenerate")
      return { json: codeInfo(newCode(need())) };
    if (key === "GET /qr/pending")
      return {
        json: challenges
          .filter((c) => c.owner === need() && c.status === "PENDING")
          .map((c) => ({
            challengeId: c.id,
            scannerUsername: c.scanner.username,
          })),
      };
    if ((m = key.match(/^POST \/qr\/pending\/(\d+)\/(approve|reject)$/))) {
      const c = challenges.find(
        (x) =>
          x.id === Number(m[1]) && x.owner === need() && x.status === "PENDING",
      );
      if (!c) throw fail(410, "Zahtjev više nije na čekanju.");
      if (m[2] === "approve") scan(c.owner, c.scanner);
      c.status = m[2] === "approve" ? "APPROVED" : "REJECTED";
      return { json: { status: c.status } };
    }
    if ((m = key.match(/^GET \/qr\/status\/([\w-]+)$/))) {
      const c = challenges.find((x) => x.token === m[1]);
      if (!c) throw fail(404, "QR kod nije pronađen.");
      return { json: { status: c.status } };
    }
    if ((m = path.match(/^\/qr\/(public|scan)\/([\w-]+)$/))) {
      const c = openCode(m[2]);
      if (m[1] === "public")
        return {
          json: {
            ownerUsername: c.owner.username,
            ownerPetName: c.owner.petName,
          },
        };
      if (c.owner === me)
        throw fail(400, "Ne možeš skenirati vlastiti QR kod!");
      if (!me) {
        const json = scan(c.owner, null, body.guestDeviceId);
        c.status = "USED";
        return { json };
      }
      checkCooldown(c.owner, me);
      c.status = "PENDING";
      c.scanner = me;
      return {
        json: {
          scanType: "REGISTERED_1ON1",
          ownerUsername: c.owner.username,
          ownerPetName: c.owner.petName,
          ownerPointsAwarded: 0,
          scannerPointsAwarded: 0,
          scannerNewBalance: me.cookies,
          message: "Čeka se potvrda druge osobe.",
        },
      };
    }
  }
  if ((m = path.match(/^\/qr\/(public|scan)\/([\w-]+)$/))) {
    const owner = users.find((u) => u.token === m[2]);
    if (!owner) throw fail(404, "QR kod nije pronađen ili više nije važeći.");
    return {
      json:
        m[1] === "scan"
          ? scan(owner, me, body.guestDeviceId)
          : { ownerUsername: owner.username, ownerPetName: owner.petName },
    };
  }
  if (key === "GET /shop/decorations")
    return { json: ITEMS.map((i) => item(me, i)) };
  if ((m = key.match(/^POST \/shop\/buy\/(\d+)$/))) {
    const i = ITEMS.find((x) => x.id === Number(m[1]));
    if (need().cookies < i.priceCookies)
      throw fail(400, "Nemaš dovoljno keksa!");
    me.cookies -= i.priceCookies;
    me.owned.set(i.id, true);
    notify(me, "PURCHASE", `Kupljeno: ${i.name}.`, -i.priceCookies);
    return { json: { newBalance: me.cookies, item: item(me, i) } };
  }
  if ((m = key.match(/^PUT \/shop\/my-decorations\/(\d+)\/toggle$/))) {
    const id = Number(m[1]);
    need().owned.set(id, !me.owned.get(id));
    return { json: item(me, ITEMS[id - 1]) };
  }
  if (key === "GET /notifications/unread") return { json: unread(need()) };
  if (key === "GET /notifications")
    return { json: notifications.filter((n) => n.userId === need().id) };
  if (key === "POST /notifications/read-all") {
    unread(need()).forEach((n) => (n.read = true));
    return { json: { message: "ok" } };
  }
  throw fail(404, "Nije pronađeno.");
}

http
  .createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const session = /unpinned_session=([\w-]+)/.exec(
      req.headers.cookie || "",
    )?.[1];
    let out;
    try {
      out = await handle(
        req.method,
        req.url.replace(/^\/api/, ""),
        raw ? JSON.parse(raw) : {},
        session,
      );
    } catch (e) {
      out = { status: e.status || 500, json: { error: e.message } };
    }
    if (out.cookie !== undefined)
      res.setHeader(
        "Set-Cookie",
        `unpinned_session=${out.cookie}; HttpOnly; SameSite=Lax; Path=/api${out.cookie ? "" : "; Max-Age=0"}`,
      );
    res.writeHead(out.status || 200, {
      "Content-Type": out.png ? "image/png" : "application/json",
      "Cache-Control": "no-store",
    });
    res.end(out.png || JSON.stringify(out.json));
  })
  .listen(PORT, "127.0.0.1", () =>
    console.log(`Zamjenski backend: http://127.0.0.1:${PORT}`),
  );
