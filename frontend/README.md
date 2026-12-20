# Unpinned · React frontend

React + Vite frontend u bojama izvornog testnog HTML-a. Izvorni
`test-frontend.html` ostaje alat za provjeru backenda.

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
  emailom. Nakon toga oba načina otvaraju isti račun, macu i keksiće.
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
imena). Koristi se postojeći `PUT /api/users/me/pet`; nick, email, QR i keksići
ostaju isti. Novo ime prikazuje se odmah i ostaje nakon ponovnog učitavanja.
Fokusirani `pet-name.spec.js` provjerava UI s kontroliranim profilima oba tipa;
za njih nije potreban Google popup, a puni e2e i dalje traži pokrenut backend.

## Ekrani i dijelovi

| Datoteka               | Odgovornost                                                    |
| ---------------------- | -------------------------------------------------------------- |
| `src/App.jsx`          | Navigacija, forme, soba, QR, gost, trgovina, račun, obavijesti |
| `src/CatRoom.jsx`      | Vektorska maca: treptanje, rep, ples/CSS okret, svjetlo lampe  |
| `src/GoogleButton.jsx` | Službeni GIS gumb, nonce i prosljeđivanje credentiala backendu |
| `src/api.js`           | API pozivi, cookie sesija, poruke greške                       |
| `src/validation.js`    | Pravila forme usklađena s backendom                            |
| `src/styles.css`       | Krem/terakota/plavo, responsive i reduced-motion prikaz        |
| `vite.config.js`       | Lokalni `/api` proxy i razvojni pristup testnom HTML-u         |

Macu je moguće kliknuti/tapnuti ili aktivirati tipkovnicom. Okret je stilizirana
CSS 3D rotacija vektorske ilustracije, nije puni 3D model. Lampa se može uključiti
ili isključiti. `prefers-reduced-motion` isključuje animacije.

Trgovina je lijeva navigacijska stavka i poseban ekran; poveznica je i uz sobu.
QR ima poseban ekran s uputama. Za snimanje koristite kameru mobitela, bez
ugrađenog kamera-skenera u ovom frontend dijelu. Poveznicu možete i zalijepiti.
Kamera otvara `/scan/<token>`; tek izričita potvrda šalje POST i dodjeljuje bodove.
Gost može potvrditi bez računa. Nagrada je postojeće backend pravilo: gost +1
vlasniku, registrirani susret +3 oboma. Lokacija se ne traži i QR ne dokazuje
fizičku blizinu. Za dva telefona potreban je svima dostupan HTTPS frontend URL;
`localhost` na telefonu ne vodi na razvojno računalo.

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

E2E testovi spremaju stvarne snimke zaslona u `docs/frontend-screenshots`.
Backend `mvn verify` provjerava autentikaciju na izoliranoj H2 memorijskoj bazi.
Google pozitivni scenariji koriste kontrolirane testne identitete; to nije dokaz
stvarnog Google popup toka. Taj tok treba ručno provjeriti nakon postavljanja
stvarnog Client ID-a i dozvoljenih izvora.

## Sigurnost i deployment handoff

- Google credential provjerava službena Java biblioteka: potpis, audience, issuer,
  rok valjanosti; dodatno tražimo verificirani email i jednokratni petominutni
  nonce vezan uz HttpOnly cookie. Credential se ne sprema u localStorage.
- Nova aplikacija koristi HttpOnly, SameSite=Lax cookie. Backend još vraća Bearer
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
  `app.frontend.base-url` na javni frontend URL i dodajte taj origin u Google.
- Poslužite `frontend/dist` sa SPA fallbackom na `index.html` za `/scan/*`,
  `/register`, `/login`, `/shop`, `/qr`, `/settings`; `/api/*` proxyajte na backend.
  `vite preview` sam ne konfigurira produkcijski API proxy.
- Postavite `H2_CONSOLE_ENABLED=false`, `SEED_DEMO_USERS=false`, `SHOW_SQL=false` prije javnog korištenja s
  pravim korisnicima. To sprječava stvaranje novih demo računa; postojeće demo račune
  iz razvojne baze nemojte prenijeti u produkciju. Trenutačni backend je studentski prototip; prije javne
  objave provjerite i trajnu bazu, backup, SMTP recovery, sigurnosne headere/CSP
  kompatibilne s GIS-om, dependency audit i paralelne QR/kupnja zahtjeve.
- Nema jamstva da su spriječeni svi napadi. Ova grana ne mijenja postojeću
  QR/reward logiku, ne dodaje geolokacijsko ograničenje i ne provodi produkcijski
  deployment umjesto člana tima zaduženog za njega.
