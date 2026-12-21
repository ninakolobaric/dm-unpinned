import { useEffect, useRef, useState } from "react";
import idleImg from "./assets/maca.webp";
import eatImg from "./assets/maca-jede.webp";
import chewImg from "./assets/maca-zvace.webp";
import sleepImg from "./assets/maca-spava.webp";
import z1 from "./assets/z1.webp";
import z2 from "./assets/z2.webp";
import z3 from "./assets/z3.webp";
import cookieImg from "./assets/keksic.webp";

/*
 * Jedan keks = jedan prolaz kroz ove korake (ms od početka).
 * frame:  idle = otvorene oči, eat = otvorena usta i zatvorene oči, chew = žvakanje
 * cookie: fly = leti do usta, 1–3 = koliko je puta zagrizen, null = pojeden
 */
const STEPS = [
  [0, "idle", "fly"],
  [420, "eat", "fly"],
  [900, "eat", 1],
  [1080, "chew", 1],
  [1260, "eat", 2],
  [1440, "chew", 2],
  [1620, "eat", 3],
  [1800, "chew", null],
  [1980, "eat", null],
  [2100, "chew", null],
  [2450, "idle", null],
];
// Bez letenja i treperenja za korisnike koji su isključili animacije.
const CALM_STEPS = [
  [0, "eat", 1],
  [1200, "idle", null],
];
const FRAMES = { idle: idleImg, eat: eatImg, chew: chewImg, sleep: sleepImg };

/** Maca pojede `treats` keksa, jedan po jedan; `onEaten(n)` javlja koliko je pojela.
 *  `asleep`: spava dok ne jede. */
export default function Cat({
  name = "Mica",
  treats = 0,
  asleep = false,
  onEaten,
}) {
  const [step, setStep] = useState(null);
  const done = useRef(onEaten);
  done.current = onEaten;
  // Kod većih nagrada zadnji zalogaji idu odjednom da animacija ne traje predugo.
  const portion = treats > 5 ? treats - 4 : 1;

  useEffect(() => {
    if (treats <= 0) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const steps = calm ? CALM_STEPS : STEPS;
    const timers = steps.map(([at, frame, cookie]) =>
      setTimeout(() => setStep({ frame, cookie }), at),
    );
    timers.push(
      setTimeout(
        () => {
          setStep(null);
          done.current?.(portion);
        },
        steps.at(-1)[0] + 120,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [treats, portion]);

  const frame = step?.frame || (asleep ? "sleep" : "idle");
  const cookie = step?.cookie ?? null;
  return (
    <span className="cat" data-frame={frame}>
      {Object.entries(FRAMES).map(([key, src]) => (
        <img
          key={key}
          src={src}
          alt=""
          width="640"
          height="802"
          draggable="false"
          className={key === frame ? "frame on" : "frame"}
        />
      ))}
      {frame === "idle" && <img src={chewImg} alt="" className="frame blink" />}
      {frame === "sleep" && (
        <span className="zzz">
          {[z1, z2, z3].map((src) => (
            <img key={src} src={src} alt="" />
          ))}
        </span>
      )}
      {cookie !== null && (
        <span className={`bite bite-${cookie}`}>
          <img src={cookieImg} alt="" draggable="false" />
        </span>
      )}
      {typeof cookie === "number" && (
        <span className="crumbs" key={cookie}>
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      <span className="sr-only" role="status">
        {step ? `${name} jede keks.` : asleep ? `${name} spava.` : ""}
      </span>
    </span>
  );
}
