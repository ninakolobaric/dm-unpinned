/** Obavijest o eksperimentu i podacima. Ako se promijeni baza, uskladi i ovaj tekst. */
export default function InfoPage({ onBack, signedIn }) {
  return (
    <main className="info-page">
      <h1>O eksperimentu i tvojim podacima</h1>
      <p>
        Unpinned je studentski projekt na kolegiju Društvene mreže. Ispitujemo
        potiču li virtualna maca i keksi ljude na druženje uživo, i je li im to
        ugodno. Sudjelovanje je dobrovoljno i možeš odustati kad god želiš.
      </p>
      <h2>Što spremamo</h2>
      <ul>
        <li>
          <b>Račun:</b> korisničko ime, email, ime mace i zaštićeni (hashirani)
          zapis lozinke. Ako koristiš Google, i oznaku tvog Google računa.
        </li>
        <li>
          <b>Susrete:</b> tko je s kim potvrdio susret, kada i koliko je keksa
          dobio.
        </li>
        <li>
          <b>Korištenje:</b> stanje keksa, kupljene predmete, obavijesti i
          vrijeme prijave.
        </li>
        <li>
          <b>Goste bez računa:</b> nasumičnu oznaku uređaja u hashiranom obliku,
          da isti gost ne potvrdi susret više puta zaredom.
        </li>
      </ul>
      <h2>Što ne tražimo</h2>
      <p>
        Ne tražimo lokaciju, kontakte ni fotografije. Kamera služi samo za
        čitanje QR koda: slika ostaje na tvom uređaju i ne sprema se.
      </p>
      <h2>Za što ih koristimo</h2>
      <p>
        Za rad aplikacije i za zbirne rezultate projekta, na primjer koliko je
        ljudi potvrdilo susret u jednom danu. U izvješću ne objavljujemo imena
        ni email adrese.
      </p>
      <h2>Brisanje</h2>
      <p>
        Račun možeš obrisati u Mom računu, na dnu stranice. Brišu se tvoji
        podaci, maca, predmeti i susreti potvrđeni tvojim kodom. U susretima
        koje je vodio prijatelj tvoje se ime uklanja, ali obavijesti koje su
        prijatelji već primili mogu ga i dalje sadržavati.
      </p>
      <p>Imaš pitanje? Javi se članu tima koji te pozvao na testiranje.</p>
      <button className="secondary" onClick={onBack}>
        {signedIn ? "Natrag na moj račun" : "Natrag na prijavu"}
      </button>
    </main>
  );
}
