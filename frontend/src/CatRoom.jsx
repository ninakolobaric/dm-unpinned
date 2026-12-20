import { useEffect, useState } from "react";
import { Lightbulb, Sparkles } from "lucide-react";
export default function CatRoom({
  name = "Mica",
  compact = false,
  decorations = [],
}) {
  const [lit, setLit] = useState(true);
  const [dancing, setDancing] = useState(false);
  useEffect(() => {
    if (!compact) return;
    const timer = setInterval(() => {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        setDancing(true);
    }, 16000);
    return () => clearInterval(timer);
  }, [compact]);
  return (
    <div className={`room ${lit ? "lit" : ""} ${compact ? "compact" : ""}`}>
      <div className="room-grain" />
      <div className="room-window">
        <div />
        <span />
      </div>
      <div className="wall-art">
        a little
        <br />
        <b>more together.</b>
        <span>✦</span>
      </div>
      <div className="floor" />
      <div className="rug" />
      <div className="plant">
        <span>🌿</span>
        <i />
      </div>
      <button
        className="lamp"
        onClick={() => setLit(!lit)}
        aria-label={lit ? "Ugasi lampu" : "Upali lampu"}
        aria-pressed={lit}
      >
        <span className="lamp-light" />
        <span className="lamp-shade" />
        <span className="lamp-pole" />
        <span className="lamp-base" />
      </button>
      <button
        className={`cat-button ${dancing ? "dancing" : ""}`}
        onClick={() => setDancing(true)}
        onAnimationEnd={() => setDancing(false)}
        aria-label={`Zapleši s macom ${name}`}
      >
        <svg
          className="cat"
          viewBox="0 0 260 250"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="127"
            cy="229"
            rx="80"
            ry="10"
            fill="#8c5a3b"
            opacity=".15"
          />
          <path
            className="tail"
            d="M172 201C230 205 247 164 217 150C198 142 191 159 203 164"
            stroke="#ba7045"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M77 203C73 148 83 126 124 126C169 126 180 158 177 207Z"
            fill="#d68b53"
          />
          <ellipse cx="128" cy="186" rx="31" ry="38" fill="#f7d8af" />
          <path
            d="M63 84L62 21Q63 10 76 18L106 44M153 43L190 17Q201 11 199 28L194 88"
            fill="#d68b53"
          />
          <path d="M72 59L72 30L98 50M164 50L190 29L189 63" fill="#e9b9a3" />
          <path
            d="M61 94C57 56 85 40 127 40C176 40 201 62 197 99C196 135 168 153 126 153C85 153 60 131 61 94"
            fill="#e8a56c"
          />
          <path
            d="M114 42L119 61M130 42L131 59M147 43L143 60"
            stroke="#b76c3f"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <ellipse
            cx="91"
            cy="112"
            rx="15"
            ry="8"
            fill="#d78670"
            opacity=".5"
          />
          <ellipse
            cx="168"
            cy="112"
            rx="15"
            ry="8"
            fill="#d78670"
            opacity=".5"
          />
          <g className="eyes">
            <ellipse cx="99" cy="94" rx="6" ry="9" fill="#3e302b" />
            <ellipse cx="157" cy="94" rx="6" ry="9" fill="#3e302b" />
            <circle cx="101" cy="91" r="2" fill="white" />
            <circle cx="159" cy="91" r="2" fill="white" />
          </g>
          <path d="M121 109Q128 105 135 109L128 116Z" fill="#9c5e54" />
          <path
            d="M128 116V120M128 120Q119 129 114 121M128 120Q137 129 142 121"
            stroke="#714936"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M83 112L49 106M82 121L46 124M175 112L208 107M175 122L211 126"
            stroke="#95643f"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M89 183L84 218Q83 229 102 227L113 226L115 194M143 194L145 226L162 228Q179 229 173 214L166 183"
            fill="#e8a56c"
          />
          <path
            d="M94 221V226M102 222V227M155 222V227M163 222V227"
            stroke="#b67548"
            strokeWidth="2"
          />
          <path d="M90 148Q127 164 166 148" stroke="#71948b" strokeWidth="7" />
          <circle cx="128" cy="156" r="7" fill="#e8bb64" />
        </svg>
      </button>
      <div className="decorations" aria-label="Postavljeni predmeti">
        {decorations.map((d) => (
          <span key={d.id} title={d.name}>
            {{
              MILK_BOWL: "🥛",
              YARN_BALL: "🧶",
              SCRATCHING_POST: "🪵",
              COZY_BED: "🛏️",
              POTTED_PLANT: "🪴",
              PAW_RUG: "🐾",
              CAT_ARMCHAIR: "🪑",
              WARM_LAMP: "💡",
            }[d.code] || "🧶"}
          </span>
        ))}
      </div>
      <span className="room-caption">
        <Sparkles size={13} /> Klikni macu za mali ples
      </span>
      <span className="lamp-hint">
        <Lightbulb size={13} /> Lampa se može ugasiti
      </span>
    </div>
  );
}
