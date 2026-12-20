/* Predmeti iz trgovine, nacrtani istim sivim obrisom kao maca. */
const line = {
  stroke: "#324a51",
  strokeWidth: 3.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};
const ART = {
  MILK_BOWL: [
    "0 0 100 56",
    <g {...line}>
      <path d="M9 20C12 45 24 53 50 53S88 45 91 20Z" fill="#f3afc0" />
      <ellipse cx="50" cy="19" rx="42" ry="14" fill="#fff" />
      <path d="M24 19q8-6 14 0" fill="none" opacity=".35" />
    </g>,
  ],
  YARN_BALL: [
    "0 0 100 90",
    <g {...line}>
      <path d="M70 76c14 8 20 2 27 8" fill="none" stroke="#b9627c" />
      <circle cx="45" cy="45" r="39" fill="#f3afc0" />
      <path
        d="M14 28c22 2 44 18 54 46M28 12c24 6 46 26 54 48M9 52c16 2 28 12 34 29M78 26C58 24 28 40 18 70"
        fill="none"
        stroke="#b9627c"
      />
    </g>,
  ],
  SCRATCHING_POST: [
    "0 0 100 200",
    <g {...line}>
      <rect x="8" y="180" width="84" height="16" rx="6" fill="#d8a273" />
      <rect x="35" y="30" width="30" height="150" fill="#ecd2b4" />
      <path
        d="M35 52l30-8M35 72l30-8M35 92l30-8M35 112l30-8M35 132l30-8M35 152l30-8M35 172l30-8"
        stroke="#b98556"
      />
      <rect x="14" y="12" width="72" height="20" rx="9" fill="#fff" />
      <path d="M78 32v26" />
      <circle cx="78" cy="66" r="8" fill="#f3afc0" />
    </g>,
  ],
  COZY_BED: [
    "0 0 200 90",
    <g {...line}>
      <path
        d="M8 50C6 22 44 8 100 8s94 14 92 42c0 24-34 34-92 34S8 74 8 50Z"
        fill="#6aa5cf"
      />
      <ellipse cx="100" cy="42" rx="70" ry="23" fill="#e1f0f9" />
      <path d="M20 62q10 9 26 12M154 74q16-3 26-12" fill="none" opacity=".5" />
    </g>,
  ],
  POTTED_PLANT: [
    "0 0 100 120",
    <g {...line}>
      <path
        d="M50 76C46 50 26 44 12 46c4 18 18 28 38 30ZM50 76c0-30 10-48 30-54 8 22-4 46-30 54ZM50 76C38 56 34 28 46 8c16 18 16 46 4 68Z"
        fill="#8fb08a"
      />
      <path d="M26 76h48l-7 40H33Z" fill="#d98c6a" />
      <path d="M21 72h58v12H21Z" fill="#e6a183" />
    </g>,
  ],
  PAW_RUG: [
    "0 0 300 80",
    <g {...line}>
      <ellipse cx="150" cy="40" rx="146" ry="36" fill="#f9e3e8" />
      <ellipse
        cx="150"
        cy="40"
        rx="128"
        ry="28"
        fill="none"
        strokeDasharray="7 8"
        stroke="#d58fa3"
      />
      {[40, 248].map((x) => (
        <g key={x} fill="#d58fa3" stroke="none">
          <ellipse cx={x} cy="44" rx="11" ry="6" />
          <ellipse cx={x - 12} cy="36" rx="4" ry="3" />
          <ellipse cx={x - 4} cy="32" rx="4" ry="3" />
          <ellipse cx={x + 5} cy="32" rx="4" ry="3" />
          <ellipse cx={x + 13} cy="36" rx="4" ry="3" />
        </g>
      ))}
    </g>,
  ],
  CAT_ARMCHAIR: [
    "0 0 160 170",
    <g {...line}>
      <path d="M34 152v14M126 152v14" />
      <path d="M26 92C20 30 40 8 80 8s60 22 54 84v50H26Z" fill="#7a8fb5" />
      <path d="M36 92h88v44H36Z" fill="#93a6c8" />
      <path
        d="M8 86c0-14 26-16 28 0v66H14c-6-20-6-44-6-66ZM152 86c0-14-26-16-28 0v66h22c6-20 6-44 6-66Z"
        fill="#7a8fb5"
      />
      <path d="M62 40h.1M98 40h.1M80 62h.1" strokeWidth="7" />
    </g>,
  ],
  WARM_LAMP: [
    "0 0 100 260",
    <g {...line}>
      <path d="M50 78v166" strokeWidth="6" />
      <ellipse cx="50" cy="247" rx="28" ry="8" fill="#d8a273" />
      <path d="M28 12h44l22 66H6Z" fill="#ffe2a0" />
    </g>,
  ],
};
export default function Decor({ code }) {
  const [viewBox, art] = ART[code] || ART.YARN_BALL;
  return (
    <svg viewBox={viewBox} aria-hidden="true" className="decor-art">
      {art}
    </svg>
  );
}

// Katalog u već stvorenim bazama nema hrvatska slova, pa tekst za prikaz ide po kodu.
const TEXT = {
  MILK_BOWL: [
    "Zdjelica s mlijekom",
    "Topla keramička zdjelica za tvoju mačku.",
  ],
  YARN_BALL: ["Klupko vune", "Šareno klupko za bezbrižnu igru nakon druženja."],
  SCRATCHING_POST: ["Grebalica", "Visoka drvena grebalica za oštrenje kandži."],
  COZY_BED: ["Mekani krevetić", "Udoban jastuk za popodnevno drijemanje."],
  POTTED_PLANT: [
    "Biljka u tegli",
    "Zelena sobna biljka koja osvježava prostor.",
  ],
  PAW_RUG: ["Tepih sa šapicama", "Mekani tepih ispod mačke."],
  CAT_ARMCHAIR: [
    "Kraljevska fotelja",
    "Plišana fotelja za najveću uživanciju.",
  ],
  WARM_LAMP: [
    "Podna lampa",
    "Ugodno ambijentalno svjetlo za večernju atmosferu.",
  ],
};
export function itemText(item) {
  const [name, description] = TEXT[item.code] || [item.name, item.description];
  return { ...item, name, description };
}
