# Frontend onboarding

Aktualne upute za Windows, React + Vite, Google klijent, povezivanje načina
prijave, testove i predaju deployment timu nalaze se u [frontend/README.md](../frontend/README.md).

Radite u vlastitoj grani (`sasha/frontend-auth`). Izvorni `test-frontend.html`
ostaje u korijenu; novi frontend je zaseban direktorij `frontend/`.
Ne commitati `data/`, `target/`, `node_modules/`, `.env` ili privatne ključeve.

Prije slanja:

```sh
git status
git diff --check
git diff
# Dodajte samo datoteke namijenjene ovoj promjeni.
git add frontend backend .gitignore upute/frontend_onboarding.md docs/frontend-screenshots
git commit -m "feat: add React frontend and linked Google authentication"
git push -u origin sasha/frontend-auth
```

Otvorite pull request prema `main` i zatražite pregled backend izmjena.
Za Google popup napišite je li stvarno ručno testiran s vašim Client ID-em;
backend testni identiteti nisu zamjena za tu provjeru.
