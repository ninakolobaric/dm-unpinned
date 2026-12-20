# Kako testirati novu verziju

Treba: Java 17 ili novija, Maven, Node.js 22.12 ili noviji. Naredbe su za PowerShell.

## 1. Pokretanje

Prvi terminal:

```powershell
cd backend
$env:GOOGLE_CLIENT_ID = "OVDJE_CLIENT_ID"   # bez ovoga radi sve osim Google prijave
mvn spring-boot:run
```

Drugi terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Otvori <http://localhost:5173>. Demo računi: `ana` i `marko`, lozinka `lozinka123`.
Mobilni prikaz u Chromeu ili Edgeu: F12, zatim Ctrl+Shift+M.

Samo sučelje, bez Jave: umjesto prvog terminala u mapi `frontend` pokreni
`npm run mock`. Podaci tada nestaju gašenjem.

Za čisti početak ugasi backend i preimenuj mapu `backend/data`. Time nestaju svi
lokalni računi i keksi, a demo računi nastaju ponovno.

## 2. Maca i soba

| Napravi                            | Treba se dogoditi                                                 |
| ---------------------------------- | ----------------------------------------------------------------- |
| Prijavi se kao `ana`               | U sobi su prozor, upaljena svjetiljka, maca i tanjur s keksom     |
| Klikni macu                        | Poskoči i okrene se oko sebe                                      |
| Klikni svjetiljku                  | Soba se zamrači, u prozoru je mjesec, maca spava i izlaze slova z |
| Ponovno klikni svjetiljku ili macu | Svjetlo se upali i maca se probudi                                |
| Klikni keks na tanjuru             | Maca zatvori oči, otvori usta i pojede ga; broj keksa ostaje isti |
| Ugasi svjetlo pa klikni keks       | Svjetlo se upali i maca jede                                      |

## 3. Susret i keksi

Otvori dva odvojena prozora: običan kao `ana` i anonimni (Ctrl+Shift+N) kao `marko`.

> Koraci ispod vrijede za sadašnji backend. S granom `backend` (kodovi od 120 s) nakon
> koraka 2 Ana dobiva prozor „Druži li se marko s tobom?“, a kekse oboje dobiva tek kad
> ona potvrdi. Provjeri i: odbrojavanje, gumb **Novi kod**, odbijanje, istekli kod i
> ponovno otvaranje iskorištene poveznice.

1. Kao Ana: **Susret**, zatim **Kopiraj poveznicu**.
2. Kao Marko: zalijepi je u adresnu traku i klikni **Da, družimo se**.
   Markova maca jede, a stanje mu raste za 3.
3. Vrati se na Anin glavni ekran. Najkasnije za nekoliko sekundi njena maca jede, a
   stanje raste za 3.
4. Kao Marko ponovno potvrdi istu poveznicu: pojavi se poruka o čekanju od 120 minuta.
5. Kao gost: u drugom pregledniku bez prijave otvori Markovu poveznicu i potvrdi.
   Marko dobiva 1 keks.
6. Kamera: kao Marko odaberi **Skeniraj prijateljev kod** i pokaži kameri Anin kod s
   drugog ekrana. Prije potvrde mora pisati Anino ime.

Na mobitelu kamera radi tek na objavljenoj HTTPS adresi. `localhost` na mobitelu ne
otvara aplikaciju s računala.

## 4. Račun i trgovina

- Registriraj novi račun. Bez kvačice da znaš za eksperiment registracija ne prolazi.
- U **Trgovini** kupi predmet i provjeri da je u sobi. Spremi ga pa vrati.
- U **Mom računu** promijeni ime mace i odjavi se.
- Novi račun obriši na dnu **Mog računa**. Ponovna prijava ne smije uspjeti.
- Prijavi se Googleom, obriši taj račun uz upis korisničkog imena.

U Trgovini na nedostupnom predmetu piše „Nedostaje # keksa“.

## 5. Automatski testovi

```powershell
cd backend
mvn verify
cd ../frontend
npm test
npm run build
```

E2E testovi mijenjaju demo podatke i očekuju svježe stanje. Zato u jednom terminalu
pokreni `npm run mock`, a u drugom:

```powershell
npx playwright install chromium
npm run test:e2e
```

Ako nešto ne radi, zapiši korak, što se dogodilo, preglednik i poruku iz terminala.
