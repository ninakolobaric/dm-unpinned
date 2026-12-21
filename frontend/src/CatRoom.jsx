import { useState } from "react";
import Cat from "./Cat";
import Decor, { itemText } from "./Decor";
import cookieImg from "./assets/keksic.webp";

/**
 * Soba s macom: prozor, svjetiljka i tanjur s keksom uvijek su tu.
 * Klik na macu okrene je, a klik na svjetiljku gasi svjetlo i maca zaspi. Predmeti kupljeni u trgovini stoje na svom mjestu (CSS klasa slot-<code>).
 * `treats` su stvarno osvojeni keksi koje maca još nije pojela. Keks na tanjuru je
 * besplatna igra: ne mijenja stanje računa.
 */
export default function CatRoom({
  name = "Mica",
  decorations = [],
  treats = 0,
  onEaten,
  compact = false,
}) {
  const [lit, setLit] = useState(true);
  const [dancing, setDancing] = useState(false);
  const [snack, setSnack] = useState(0);
  const eating = treats > 0 || snack > 0;
  const lamp = decorations.some((d) => d.code === "WARM_LAMP");
  function toggleLight() {
    setDancing(false);
    setLit(!lit);
  }
  return (
    <div className={`room ${compact ? "compact" : ""} ${lit ? "" : "dim"}`}>
      <div className="floor" />
      <div className="stage">
        <div className="room-window">
          <span className="sun" />
          <span className="hill" />
        </div>
        <div className="shadow" />
        {decorations
          .filter((d) => d.code !== "WARM_LAMP")
          .map((d) => (
            <span
              key={d.code}
              className={`slot slot-${d.code}`}
              role="img"
              aria-label={itemText(d).name}
            >
              <Decor code={d.code} />
            </span>
          ))}
        <button
          type="button"
          className="ceiling-lamp"
          onClick={toggleLight}
          aria-label={lit ? "Ugasi svjetlo" : "Upali svjetlo"}
        >
          {lit && <span className="glow" />}
          <svg viewBox="0 0 100 100" aria-hidden="true" className="decor-art">
            <g stroke="#324a51" strokeWidth="4" strokeLinejoin="round">
              <path d="M50 0v44" />
              <circle
                cx="50"
                cy="84"
                r="11"
                fill={lit ? "#ffffff" : "#95b0b7"}
              />
              <path
                d="M8 82C10 56 28 42 50 42s40 14 42 40Z"
                fill={lit ? "#f2d5a3" : "#90809c"}
              />
            </g>
          </svg>
        </button>
        {lamp && (
          <button
            type="button"
            className="slot slot-WARM_LAMP"
            onClick={toggleLight}
            aria-label={lit ? "Ugasi podnu lampu" : "Upali podnu lampu"}
          >
            {lit && <span className="glow" />}
            <Decor code="WARM_LAMP" />
          </button>
        )}
        <button
          type="button"
          className={`cat-button ${dancing ? "dancing" : ""}`}
          onClick={() => {
            if (!lit) setLit(true);
            else if (!eating) setDancing(true);
          }}
          onAnimationEnd={(e) =>
            e.target === e.currentTarget && setDancing(false)
          }
          aria-label={lit ? `Zapleši s macom ${name}` : `Probudi macu ${name}`}
        >
          <Cat
            name={name}
            asleep={!lit}
            treats={treats + snack}
            onEaten={(n) => (treats > 0 ? onEaten?.(n) : setSnack(0))}
          />
        </button>
        <button
          type="button"
          className="plate"
          disabled={eating}
          onClick={() => {
            setDancing(false);
            setLit(true);
            setSnack(1);
          }}
          aria-label={`Počasti macu ${name} keksom`}
        >
          <span className="plate-dish" />
          <img
            src={cookieImg}
            alt=""
            draggable="false"
            className={eating ? "taken" : ""}
          />
          <span className="plate-label">Počasti me</span>
        </button>
      </div>
      {!compact && <p className="name-plate">{name}</p>}
    </div>
  );
}
