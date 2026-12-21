# Unpinned · React frontend

React + Vite frontend, prilagođen prvenstveno mobitelima. Maca i keks su naše
ilustracije. Izvorni `test-frontend.html` ostaje alat za provjeru backenda.

## Windows / VS Code

Otvorite korijen repozitorija. U jednom PowerShell terminalu:

```powershell
cd backend
mvn verify
# Opcionalno, nakon stvaranja Google Web clienta:
$env:GOOGLE_CLIENT_ID = "VAS_CLIENT_ID.apps.googleusercontent.com"
mvn spring-boot:run
```

U drugom terminalu, iz korijena repozitorija:

```powershell
cd frontend
npm ci
npm run dev
```

Otvorite http://localhost:5173. Demo prijava: `ana` / `lozinka123` ili
`marko` / `lozinka123`. Za nove račune lozinka mora imati najmanje 10 znakova;
postojeći demo računi i dalje rade. JDK 17+ i Maven potrebni su za backend.
Koristite Node 22.12+ ili kompatibilnu noviju verziju prema Vite zahtjevima.

Port 5173 je fiksan zbog Google dozvoljenih izvora i backend Origin provjere.
Ne pokrećite dva frontenda ili dva backenda na istom portu. Zaustavljanje: Ctrl+C.
Backend nema HTML početnu stranicu na portu 8080: korijenski URL vraća 404.

### Rad na sučelju bez Jave i Mavena

```powershell
npm run mock   # zamjenski backend u memoriji na portu 8080
npm run dev    # u drugom terminalu
```

`tests/mock-backend.mjs` vraća iste putanje i polja kao pravi backend i ima iste
demo račune. Podaci nestaju gašenjem. Služi samo za razvoj sučelja i ne zamjenjuje
provjeru s pravim backendom. Kad se promijeni API, uskladi i njega.

## Google prijava — potrebno stvarno podesiti

1. Google Cloud Console → odaberite/napravite projekt **Unpinned**.
2. Google Auth Platform → Branding: naziv, kontakt i developer email.
3. Audience: External ako koristite osobne Google račune. Za Sign in with Google
   samo s osnovnim scopes (openid/email/profile), test-user allowlist nije potreban
   ni u Testing načinu. Dodatni scopes ili organizacijske politike mijenjaju uvjete.
4. Clients → Create client → **Web application**.
5. Authorized JavaScript origins: `http://localhost`, `http://localhost:5173`,
   `http://127.0.0.1:5173`. Ne dodavati putanje u origins.
6. Kopirajte Client ID. Za ovaj GIS popup + JavaScript callback tijek ne treba
   redirect URI niti Client Secret. Samo osnovni identitet (email/profile/openid),
   bez pristupa Gmail porukama ili drugim API-jima.
7. Postavite `GOOGLE_CLIENT_ID` u PowerShell terminalu backenda prije njegova
   pokretanja. Ako već radi, Ctrl+C i ponovno `mvn spring-boot:run`.
8. Osvježite frontend. Google gumb renderira službeni Google Identity Services.
   Bez konfiguracije ručna prijava radi, a Google je jasno označen kao nedostupan.

Službene upute:
https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid
https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
https://support.google.com/cloud/answer/15549945?hl=en

### Jedan račun, dva načina prijave

- **Ručna registracija → Google:** prijavite se postojećom lozinkom, otvorite
  **Moj račun**, unesite trenutačnu lozinku i odaberite Google račun s istim
  emailom. Nakon toga oba načina otvaraju isti račun, macu i kekse.
- **Google registracija → ručna prijava:** Google stvara slučajan jedinstveni
  nadimak. U **Moj račun** promijenite ga i postavite zasebnu lozinku aplikacije
  unutar 10 minuta od Google prijave. Potom se možete prijaviti emailom ili
  nadimkom i tom lozinkom. To nije vaša Google lozinka.
- Podudaranje emaila samo po sebi ne spaja postojeće račune. Spajanje traži
  dokaz Google identiteta i postojeću lokalnu lozinku, što sprječava preuzimanje
  postojećeg ručnog računa. Dva već odvojena računa s različitim emailovima ne
  spajamo i ne prenosimo napredak automatski.
- Google `sub` je trajna veza identiteta; promjena nadimka je ne mijenja.
- Nadimci se spremaju malim slovima: 3–30 znakova A–Z, 0–9 i `_`. Sljedeća
  prijava koristi novo ime ili stalni email, a ne staro ime.
- Oporavak zaboravljene lozinke emailom još nije implementiran. Povezani Google
  ostaje alternativni ulaz. Ne obećavati puni oporavak dok se ne doda verificirani
  email reset i njegova isporuka.

### Ime mace

Ime mace je odvojeno od korisničkog imena. Ručna registracija može ga zadati
odmah, a Google registracija počinje s imenom Mica. Oba tipa računa mogu ga
promijeniti u **Moj račun → Kako se zove tvoja maca?** (1–50 znakova, bez praznog
imena). Koristi se postojeći `PUT /api/users/me/pet`; nick, email, QR i keksi
ostaju isti. Novo ime prikazuje se odmah i ostaje nakon ponovnog učitavanja.
Fokusirani `pet-name.spec.js` provjerava UI s kontroliranim profilima oba tipa;
za njih nije potreban Google popup, a puni e2e i dalje traži pokrenut backend.

## Ekrani i dijelovi

| Datoteka               | Odgovornost                                                     |
| ---------------------- | --------------------------------------------------------------- |
| `src/App.jsx`          | Navigacija, prijava, glavni ekran, susret, trgovina, račun      |
| `src/Cat.jsx`          | Maca i animacija jedenja (koraci su u `STEPS`)                  |
| `src/CatRoom.jsx`      | Soba, svjetiljka, predmeti, keks na tanjuru, okret mace         |
| `src/Decor.jsx`        | SVG crteži osam predmeta iz trgovine                            |
| `src/QrScanner.jsx`    | Čitanje QR koda kamerom; slika ostaje na uređaju                |
| `src/InfoPage.jsx`     | Obavijest o eksperimentu i podacima (`/info`)                   |
| `src/GoogleButton.jsx` | Službeni GIS gumb, nonce i prosljeđivanje credentiala backendu  |
| `src/api.js`           | API pozivi, cookie sesija, poruke greške                        |
| `src/validation.js`    | Pravila forme usklađena s backendom i čitanje poveznice susreta |
| `src/styles.css`       | Boje iz ilustracija, mobilni prikaz, reduced-motion             |
| `src/assets/`          | Izrezane sličice mace i keksa                                   |
| `public/`              | PWA manifest i ikone                                            |

### Kad maca jede

- Vlastito skeniranje: odmah nakon potvrde, na ekranu susreta.
- Netko je skenirao tvoj kod: na glavnom ekranu, kad stigne obavijest
  `QR_SCANNED_OWNER` (provjera svakih 5 sekundi).
- Klik na keks na tanjuru: samo igra, ne mijenja stanje računa.

Stanje na ekranu raste sa svakim pojedenim keksom, ali backend ga je već spremio:
animacija ništa ne dodjeljuje. Jedenje ne troši kekse; troši ih samo trgovina.
Zadnja pojedena nagrada pamti se u `localStorage`, pa se animacija ne ponavlja
nakon osvježavanja. Sličice: `maca` (miruje), `maca-jede` (otvorena usta, zatvorene
oči) i `maca-zvace` (zatvorene oči i usta, složena od prve dvije).

### Okret i spavanje

Klik na macu okrene je oko sebe. Klik na svjetiljku gasi svjetlo i maca zaspi
(`maca-spava`, slova `z1`–`z3`). Budi je ponovno paljenje, klik na nju ili keks s
tanjura. Prozor, svjetiljka i tanjur uvijek su u sobi. Podna lampa iz trgovine dodatan
je ukras i pali se i gasi zajedno sa svjetiljkom.

Koraci za ručno testiranje su u `upute/testiranje.md`.

### Boje i kontrast

Paleta je na vrhu `src/styles.css`, zajedno s dopuštenim parovima teksta i podloge.
Tekst je uvijek `--ink` ili `--choco` na svijetloj podlozi, odnosno bijel na tamnoj
(najmanje 4,5 : 1). `--mist` i `--plum` koriste se samo za rubove i trake.
Predmeti iz trgovine (`src/Decor.jsx`) namjerno imaju vlastite, šarenije boje.

### Kratkotrajni kodovi i potvrda druge osobe

Sučelje je pripremljeno za backend granu s tablicom `qr_challenges`:

- `GET /qr/info` s `remainingSeconds` ili `expiresAt` uključuje odbrojavanje, gumb
  „Novi kod“ (`POST /qr/regenerate`) i provjeru zahtjeva (`GET /qr/pending`, svake 3 s).
- Vlasniku koda otvara se prozor; odluka ide na `/qr/pending/{id}/approve` ili `/reject`.
- Osoba koja je skenirala čeka preko `GET /qr/status/{token}` (svake 2 s). Keksi se
  prikazuju tek nakon potvrde. Ako ode s ekrana, nagradu vidi na glavnom ekranu.
- `410 Gone`: prikazuje se tekst iz polja `error` i gumb „Skeniraj novi kod“.

Ako backend ne šalje ta polja, sve radi po starom. Nazivi polja koji nisu bili
dogovoreni pretpostavljeni su samo u `src/meeting.js`: `challengeId` ili `id`,
`scannerUsername`, te `status` (PENDING, APPROVED, REJECTED, EXPIRED). Na backendu treba
postaviti `app.qr.require-owner-confirmation=true`.

`npm run mock` oponaša tu novu verziju. Sadašnji backend: `$env:MOCK_QR = "stari"`.

### Skeniranje

„Skeniraj“ otvara kameru u aplikaciji; kod se može otvoriti i običnom kamerom
mobitela ili zalijepiti kao poveznica. Iz QR koda uzima se samo oznaka iz `/scan/…`,
pa strani kod ne može odvesti na drugu stranicu. Tek izričita potvrda dodjeljuje
kekse: gost +1 vlasniku, dvoje korisnika +3 svakome. Lokacija se ne traži, a QR ne
dokazuje fizičku blizinu. Kamera radi samo na `localhost` ili preko HTTPS-a, pa za
probu na mobitelima treba objavljena HTTPS adresa.

### Brisanje računa

`POST /api/auth/delete-account` s `{ "confirmation": "…" }`: lozinka, a za račun samo
s Google prijavom korisničko ime. Ako se u bazu dodaju nova polja ili tablice s
osobnim podacima, dopunite brisanje u `AccountService.delete` i tekst u `InfoPage.jsx`.

Obavijesti se provjeravaju svakih 5 sekundi. Toast nestaje nakon 12 sekundi ili
klikom na X; to samo po sebi ne označava obavijest pročitanom. Otvaranje panela
koristi postojeći `read-all` endpoint. API alati i testni HTML dostupni su pri dnu
samo u `npm run dev`; produkcijska build verzija ih ne prikazuje.

## Provjera

```powershell
npm test
npm run build
# Backend i frontend moraju biti pokrenuti na 8080 i 5173.
# Koristite zasebnu testnu bazu: e2e mijenja demo podatke i stvara račune.
npx playwright install chromium
npm run test:e2e
```

Ista e2e provjera može se pokrenuti i uz `npm run mock` umjesto backenda.

E2E testovi spremaju stvarne snimke zaslona u `docs/frontend-screenshots`.
Backend `mvn verify` provjerava autentikaciju na izoliranoj H2 memorijskoj bazi.
Google pozitivni scenariji koriste kontrolirane testne identitete; to nije dokaz
stvarnog Google popup toka. Taj tok treba ručno provjeriti nakon postavljanja
stvarnog Client ID-a i dozvoljenih izvora.

## Sigurnost i deployment handoff

- Google credential provjerava službena Java biblioteka: potpis, audience, issuer,
  rok valjanosti; dodatno tražimo verificirani email i jednokratni petominutni
  nonce vezan uz HttpOnly cookie. Credential se ne sprema u localStorage.
- Aplikacija koristi HttpOnly, SameSite=Lax cookie. Backend još vraća Bearer
  token za kompatibilnost izvornog simulatora; novi UI taj token ne sprema.
- Promjene s cookie sesijom traže dopušteni Origin. CORS s credentialima nije
  uključen: novi frontend i `/api` moraju biti iza istog javnog origina.
  Izvorni file HTML može koristiti Bearer API bez cookiesa.
- Lozinke su BCrypt hashirane; duljina se provjerava i po UTF-8 bajtovima.
  Promjena lozinke opoziva sve stare sesije i izdaje novu.
- Registracija/izmjene validiraju se i na serveru. Provjeravamo jedinstvenost
  nadimka/emaila, a SQL unique ograničenja štite i od istodobnih zahtjeva.
  Novi nadimci/emailovi kanoniziraju se. Za uvoz starih ručno izrađenih podataka
  prije produkcije provjerite postoje li case-insensitive duplikati.
- Osnovni in-memory IP limiter: 20 prijava / 10 min, ostali auth pozivi
  120 / 10 min. To nije distribuirana zaštita. Reverse proxy treba imati vlastiti
  limiter, limit tijela zahtjeva i provjerene postavke stvarnog IP-a.
- Neočekivane greške više ne vraćaju internu poruku exceptiona. Nedostajuća
  statička stranica vraća 404 umjesto 500.
- Za javni deployment: HTTPS, `COOKIE_SECURE=true`,
  `FRONTEND_ORIGINS=https://vas-frontend`, `GOOGLE_CLIENT_ID=...`, postavite
  `APP_FRONTEND_BASE_URL` na javni frontend URL (na njega vodi QR kod) i dodajte taj origin u Google.
- Poslužite `frontend/dist` sa SPA fallbackom na `index.html` za `/scan/*`,
  `/register`, `/login`, `/shop`, `/qr`, `/settings`, `/info`; `/api/*` proxyajte na backend.
  `vite preview` sam ne konfigurira produkcijski API proxy.
- Postavite `H2_CONSOLE_ENABLED=false`, `SEED_DEMO_USERS=false`, `SHOW_SQL=false` prije javnog korištenja s
  pravim korisnicima. To sprječava stvaranje novih demo računa; postojeće demo račune
  iz razvojne baze nemojte prenijeti u produkciju. Trenutačni backend je studentski prototip; prije javne
  objave provjerite i trajnu bazu (za PostgreSQL
  u `pom.xml` još treba dodati driver `org.postgresql:postgresql`), backup, SMTP recovery, sigurnosne headere/CSP
  kompatibilne s GIS-om, dependency audit i paralelne QR/kupnja zahtjeve.
- Nema jamstva da su spriječeni svi napadi. Ova grana ne mijenja postojeću
  QR/reward logiku (samo tekst poruka), ne dodaje geolokacijsko ograničenje i ne provodi produkcijski
  deployment umjesto člana tima zaduženog za njega.
