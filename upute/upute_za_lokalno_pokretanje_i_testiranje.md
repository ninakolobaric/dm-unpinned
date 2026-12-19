# Vodič za lokalno pokretanje i testiranje (Backend + Testni Frontend)

Ove upute služe za brzo pokretanje Spring Boot backenda i testiranje svih funkcionalnosti (prijava, virtualni ljubimac, QR kod, gost i 1-na-1 skeniranje, obavijesti i trgovina) na vlastitom računalu.

---

## 1. Gdje postaviti `test-frontend.html`?

Datoteka `test-frontend.html` je samostalna HTML stranica i **ne zahtijeva nikakvu instalaciju** (ne treba Node.js, npm niti dodatni server).

Možeš je staviti **bilo gdje na računalu**, a najpraktičnije je jedno od ova dva mjesta:
- **Opcija A (preporučeno za testiranje):** Stavi je izravno na **Desktop** (Radnu površinu) da je lako otvoriš dvoklikom, a da ti ne ulazi u Git repozitorij.
- **Opcija B (ako želiš da je vide i kolege):** Stavi je u korijen kloniranog GitHub repozitorija (pored mape `backend/`), npr.:
  ```text
  tvoj-repozitorij/
  ├── backend/
  └── test-frontend.html
  ```

---

## 2. Kako pokrenuti Backend (Spring Boot)

1. Otvori projekt u **IntelliJ IDEA**.
2. U lijevom izborniku (*Project*) otvori putanju:
   `src/main/java/com/catmeetup/backend/CatMeetupBackendApplication.java`
3. Klikni **desnim klikom** na `CatMeetupBackendApplication` i odaberi **Run 'CatMeetupBackendApplication.main()'** (ili klikni zelenu strelicu ▶ pored `main` metode).
4. Pričekaj nekoliko sekundi i prati donji prozor (**Run** konzolu).
5. Kada na dnu konzole vidiš poruku:
   ```text
   Started CatMeetupBackendApplication in X.XXX seconds
   ```
   **Backend je uspješno pokrenut** i radi na adresi `http://localhost:8080`.

> **Napomena:** Nemoj gasiti IntelliJ dok testiraš. Ako želiš zaustaviti backend, klikni crveni kvadrat (■ Stop) u IntelliJ-u.

---

## 3. Kako pokrenuti Testni Frontend i provjeriti vezu

1. Pronađi datoteku `test-frontend.html` i **otvori je dvoklikom** u pregledniku (Chrome, Edge ili Firefox).
2. U gornjem desnom kutu provjeri da u polju **Backend URL** piše `http://localhost:8080`.
3. Klikni gumb **Provjeri vezu**.
4. Ako iskoči zelena obavijest *"Veza sa Spring Boot backendom radi!"* i na dnu se učita 8 dekoracija u trgovini — **sve je uspješno spojeno!**

---

## 4. Scenariji za testiranje (Korak po korak)

Backend pri prvom pokretanju automatski kreira dva demo računa:
- **Ana** (`ana` / `lozinka123`) — mačka **Mica**, 5 kolačića
- **Marko** (`marko` / `lozinka123`) — mačka **Buco**, 3 kolačića

### Test 1: Prijava i prikaz QR koda
1. U kartici **1. Prijava / Registracija** klikni **Prijavi se kao Ana (Mica)**.
2. U kartici **3. Soba tvoje mačke & QR kod** pojavit će se soba s mačkom, stanje od 5 kolačića i generirana PNG slika Aninog QR koda.

### Test 2: Skeniranje kao GOST (bez računa) — `+1 kolačić`
1. Ispod Aninog QR koda klikni **Ubaci moj token u simulator**.
2. U kartici **2. Simulator skeniranja QR koda** klikni **Novi gost** (generira nasumičan ID uređaja gosta).
3. Klikni **Skeniraj kao GOST (bez prijave)**.
4. **Što treba vidjeti:**
   - U simulatoru se prikazuje poruka zahvale za gosta i pozivnica za registraciju.
   - Kroz najviše 4 sekunde Ani iskače obavijest da je prijatelj skenirao kod, a broj kolačića se povećava s **5 na 6**.

### Test 3: 1-na-1 skeniranje (oba korisnika prijavljena) — `+3 kolačića obojici`
1. Provjeri da je Anin QR token i dalje upisan u polju u kartici **2. Simulator skeniranja QR koda**.
2. U kartici **1. Prijava / Registracija** klikni **Odjava**, a zatim **Prijavi se kao Marko (Buco)**.
3. Klikni **Skeniraj kao PRIJAVLJENI (1-na-1)**.
4. **Što treba vidjeti:**
   - Marko dobiva poruku za skenera i **+3 kolačića** (stanje mu skoči s 3 na 6).
   - Odjavi Marka i ponovno se prijavi kao **Ana** — u kartici **4. Obavijesti** čekat će je njezina drukčija poruka da je Marko skenirao kod, a kolačići su joj skočili za još **+3**.

### Test 4: Anti-spam provjera (Cooldown)
1. Dok si prijavljen kao Marko i imaš Anin token u simulatoru, klikni još jednom **Skeniraj kao PRIJAVLJENI (1-na-1)**.
2. **Što treba vidjeti:** Crvena obavijest s greškom (HTTP 429) da ste već nedavno zabilježili druženje.

### Test 5: Kupnja i postavljanje dekoracija
1. Spusti se na karticu **5. Trgovina dekoracijama**.
2. Klikni **Kupi** na npr. *Zdjelica s mlijekom* (2 kolačića) ili *Grebalica* (5 kolačića).
3. **Što treba vidjeti:** Kolačići se automatski oduzimaju, a kupljeni predmet se odmah pojavljuje u sobi uz mačku. Gumbom **Postavljeno (sakrij)** možeš ga po želji sakriti ili vratiti.

---

## 5. Pregled baze podataka uživo (H2 Konzola)

Dok je backend pokrenut, možeš u bilo kojem trenutku pogledati sve tablice i upisane podatke u pregledniku:
1. Otvori adresu: `http://localhost:8080/h2-console`
2. Unesi sljedeće podatke:
   - **JDBC URL:** `jdbc:h2:file:./data/catmeetupdb`
   - **User Name:** `sa`
   - **Password:** *(ostavi prazno)*
3. Klikni **Connect**. S lijeve strane vidjet ćeš svih 6 tablica (`USERS`, `DECORATIONS`, `USER_DECORATIONS`, `SCAN_LOGS`, `NOTIFICATIONS`, `USER_SESSIONS`).