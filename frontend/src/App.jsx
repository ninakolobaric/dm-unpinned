import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bell,
  Camera,
  Check,
  Copy,
  Eye,
  EyeOff,
  House,
  LogOut,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import CatRoom from "./CatRoom";
import GoogleButton from "./GoogleButton";
import { api } from "./api";
import Cat from "./Cat";
import Decor, { itemText } from "./Decor";
import InfoPage from "./InfoPage";
import PendingMeeting from "./PendingMeeting";
import QrScanner from "./QrScanner";
import { awaitsApproval, meetingStatus, secondsLeft } from "./meeting";
import cookieImg from "./assets/keksic.webp";
import {
  usernameError,
  passwordError,
  safeNext,
  scanToken,
} from "./validation";

// Zadnja nagrada koju je maca već pojela, da se jedenje ne ponavlja pri svakom učitavanju.
const fedKey = (userId) => `unpinned_fed_${userId}`;
function lastFed(userId) {
  try {
    return Number(localStorage.getItem(fedKey(userId))) || 0;
  } catch {
    return 0;
  }
}
function saveFed(userId, notificationId) {
  try {
    localStorage.setItem(fedKey(userId), String(notificationId));
  } catch {
    /* bez spremanja: animacija se samo može ponoviti */
  }
}
/** Hrvatski oblik uz broj: 1 keks, 2 keksa, 5 keksa, 21 keks. */
function cookieWord(n) {
  return n % 10 === 1 && n % 100 !== 11 ? "keks" : "keksa";
}
function missing(n) {
  return `Nedostaje ${n} ${n === 1 ? "keks" : "keksa"}`;
}
function CookieIcon({ size = 20 }) {
  return (
    <img
      className="cookie-icon"
      src={cookieImg}
      alt=""
      style={{ width: size }}
    />
  );
}
function useRoute() {
  const [route, setRoute] = useState(
    window.location.pathname + window.location.search,
  );
  useEffect(() => {
    const pop = () =>
      setRoute(window.location.pathname + window.location.search);
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const navigate = useCallback((path) => {
    window.history.pushState({}, "", path);
    setRoute(path);
    window.scrollTo(0, 0);
  }, []);
  return [route, navigate];
}
function Brand() {
  return (
    <span className="brand">
      <CookieIcon size={30} />
      Unpinned
    </span>
  );
}
function PasswordField({
  label = "Lozinka",
  name = "password",
  autoComplete = "current-password",
  required = true,
  hint = "",
}) {
  const [show, setShow] = useState(false);
  return (
    <label>
      {label}
      <span className="password-field">
        <input
          name={name}
          aria-label={label}
          type={show ? "text" : "password"}
          required={required}
          maxLength={72}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="icon-button"
          onClick={() => setShow(!show)}
          aria-label={show ? "Sakrij lozinku" : "Prikaži lozinku"}
        >
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </span>
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}
function Toast({ toast, onClose }) {
  useEffect(() => {
    const id = setTimeout(() => onClose(toast.id), 12000);
    return () => clearTimeout(id);
  }, [toast.id, onClose]);
  return (
    <div className={`toast ${toast.error ? "error" : ""}`} role="status">
      <span className="toast-symbol">
        {toast.error ? <ShieldCheck size={22} /> : <CookieIcon size={26} />}
      </span>
      <p>{toast.message}</p>
      <button
        className="icon-button"
        onClick={() => onClose(toast.id)}
        aria-label="Zatvori obavijest"
      >
        <X size={16} />
      </button>
    </div>
  );
}
export default function App() {
  const [route, navigate] = useRoute(),
    path = route.split("?")[0];
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [startupError, setStartupError] = useState("");
  const [toasts, setToasts] = useState([]),
    [notifications, setNotifications] = useState([]),
    [panel, setPanel] = useState(false),
    [treats, setTreats] = useState(0),
    [shortCodes, setShortCodes] = useState(false);
  const pollNow = useRef(() => {});
  // Vlastita skeniranja: poruka treba samo ako je korisnik otišao prije potvrde.
  const ownScans = useRef(new Set()),
    leftWaiting = useRef(false);
  const seen = useRef(new Set());
  const notify = useCallback(
    (message, error = false) =>
      setToasts((old) =>
        [...old, { id: crypto.randomUUID(), message, error }].slice(-3),
      ),
    [],
  );
  const dismiss = useCallback(
    (id) => setToasts((old) => old.filter((t) => t.id !== id)),
    [],
  );
  const refresh = useCallback(async () => {
    const p = await api("/users/me");
    setUser(p);
    return p;
  }, []);
  const boot = useCallback(async () => {
    setLoading(true);
    setStartupError("");
    try {
      await refresh();
    } catch (e) {
      if (e.status !== 401) setStartupError(e.message);
    } finally {
      setLoading(false);
    }
  }, [refresh]);
  useEffect(() => {
    boot();
  }, [boot]);
  useEffect(() => {
    seen.current = new Set();
    ownScans.current = new Set();
    leftWaiting.current = false;
    setTreats(0);
    setShortCodes(false);
    if (!user?.id) return;
    let active = true;
    api("/qr/info")
      .then((info) => active && setShortCodes(secondsLeft(info) !== null))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id) return;
    let stopped = false,
      working = false;
    const poll = async () => {
      if (working) return;
      working = true;
      try {
        const list = await api("/notifications/unread");
        if (stopped) return;
        // Profil prije keksa: stanje na ekranu nikad ne padne ispod stvarnog.
        await refresh();
        if (stopped) return;
        // Vlastito skeniranje i kupnja već imaju poruku na svom ekranu.
        const late = new Set();
        for (const n of list)
          if (n.type === "QR_SCANNED_SCANNER" && !ownScans.current.has(n.id)) {
            ownScans.current.add(n.id);
            if (leftWaiting.current) late.add(n.id);
          }
        if (late.size) leftWaiting.current = false;
        const rewards = list.filter(
          (n) =>
            (n.type === "QR_SCANNED_OWNER" || late.has(n.id)) &&
            !seen.current.has(n.id),
        );
        const fed = lastFed(user.id);
        let won = 0;
        for (const n of rewards) {
          seen.current.add(n.id);
          notify(n.message);
          if (n.id > fed) won += n.pointsDelta;
        }
        if (won > 0) {
          saveFed(user.id, Math.max(...rewards.map((n) => n.id)));
          setTreats((t) => t + won);
        }
      } catch (e) {
        if (!stopped && e.status === 401) {
          setUser(null);
          notify("Prijava je istekla. Prijavi se ponovno.", true);
        }
      } finally {
        working = false;
      }
    };
    poll();
    pollNow.current = poll;
    const id = setInterval(poll, 5000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [user?.id, notify, refresh]);
  async function openNotifications() {
    if (panel) {
      setPanel(false);
      return;
    }
    try {
      const list = await api("/notifications");
      setNotifications(list);
      setPanel(true);
      await api("/notifications/read-all", { method: "POST" });
      await refresh();
    } catch (e) {
      notify(e.message, true);
    }
  }
  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
      setPanel(false);
      setToasts([]);
      navigate("/login");
    } catch (e) {
      notify(e.message, true);
    }
  }
  function authenticated(result) {
    setUser(result.user);
    navigate(safeNext(new URLSearchParams(route.split("?")[1]).get("next")));
  }
  const scanMatch = path.match(/^\/scan\/([a-zA-Z0-9-]+)$/);
  const toastStack = (
    <div className="toast-stack">
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} onClose={dismiss} />
      ))}
    </div>
  );
  if (loading)
    return (
      <div className="loading-screen">
        <Brand />

        <p>Budimo macu…</p>
      </div>
    );
  if (startupError)
    return (
      <div className="loading-screen">
        <Brand />
        <h1>Nema veze s poslužiteljem</h1>
        <p role="alert">{startupError}</p>
        <button className="primary" onClick={boot}>
          Pokušaj ponovno
        </button>
      </div>
    );
  if (path === "/info")
    return (
      <>
        <header className="public-header">
          <Brand />
        </header>
        <InfoPage
          signedIn={!!user}
          onBack={() => navigate(user ? "/settings" : "/login")}
        />
      </>
    );
  if (scanMatch)
    return (
      <>
        <header className="public-header">
          <Brand />
          <button className="text-button" onClick={() => navigate("/")}>
            {user ? "Moja maca" : "Prijava"}
          </button>
        </header>
        <ScanPage
          token={scanMatch[1]}
          user={user}
          navigate={navigate}
          refresh={refresh}
          onLeaveWaiting={() => (leftWaiting.current = true)}
        />
        {toastStack}
      </>
    );
  if (!user)
    return (
      <>
        <AuthPage
          register={path === "/register"}
          navigate={navigate}
          onAuth={authenticated}
          route={route}
        />
        {toastStack}
      </>
    );
  const active =
    path === "/shop"
      ? "shop"
      : path === "/qr"
        ? "qr"
        : path === "/settings"
          ? "settings"
          : "home";
  // Dok maca jede, stanje raste zalogaj po zalogaj.
  const shownCookies =
    active === "home" ? Math.max(0, user.cookies - treats) : user.cookies;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <nav>
          {[
            ["home", "/", House, "Moja maca"],
            ["qr", "/qr", QrCode, "Susret"],
            ["shop", "/shop", ShoppingBag, "Trgovina"],
            ["settings", "/settings", Settings, "Moj račun"],
          ].map(([key, url, Icon, label]) => (
            <button
              key={key}
              className={active === key ? "nav-item active" : "nav-item"}
              onClick={() => navigate(url)}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar">
            {user.username.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <b>{user.username}</b>
            <span>maca {user.petName}</span>
          </div>
          <button
            className="icon-button"
            onClick={logout}
            aria-label="Odjavi se"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      {shortCodes && (
        <PendingMeeting notify={notify} onDecided={() => pollNow.current()} />
      )}
      <main className="workspace">
        <header className="topbar">
          <Brand />
          <div className="topbar-actions">
            <span className="cookie-pill">
              <CookieIcon size={24} />
              <b>{shownCookies}</b>
              <span className="sr-only">{cookieWord(shownCookies)}</span>
            </span>
            <button
              className="notification-button"
              aria-label="Otvori obavijesti"
              aria-expanded={panel}
              onClick={openNotifications}
            >
              <Bell size={24} />
              {user.unreadNotificationsCount > 0 && (
                <i>{user.unreadNotificationsCount}</i>
              )}
            </button>
          </div>
        </header>
        {panel && (
          <section className="notification-panel">
            <div className="section-heading">
              <h2>Obavijesti</h2>
              <button
                className="icon-button"
                onClick={() => setPanel(false)}
                aria-label="Zatvori panel"
              >
                <X size={18} />
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="empty">
                Još nema obavijesti. Stići će kad netko potvrdi susret s tobom.
              </p>
            ) : (
              notifications.map((n) => (
                <article key={n.id}>
                  <CookieIcon size={26} />
                  <div>
                    <p>{n.message}</p>
                    <time>{new Date(n.createdAt).toLocaleString("hr-HR")}</time>
                  </div>
                </article>
              ))
            )}
          </section>
        )}
        {active === "home" && (
          <HomePage
            user={user}
            navigate={navigate}
            cookies={shownCookies}
            treats={treats}
            onEaten={(n) => setTreats((t) => Math.max(0, t - n))}
          />
        )}
        {active === "qr" && (
          <QrPage
            user={user}
            notify={notify}
            navigate={navigate}
            startScanning={route.includes("skeniraj")}
          />
        )}
        {active === "shop" && (
          <ShopPage user={user} refresh={refresh} notify={notify} />
        )}
        {active === "settings" && (
          <SettingsPage
            user={user}
            setUser={setUser}
            notify={notify}
            navigate={navigate}
            logout={logout}
          />
        )}
        {import.meta.env.DEV && (
          <details className="dev-tools">
            <summary>Alati za razvoj i provjeru API-ja</summary>
            <p>
              Frontend: {window.location.origin} · Backend: proxy na port 8080
            </p>
            <button
              className="secondary"
              onClick={async () => {
                try {
                  const list = await api("/shop/decorations");
                  notify(`Veza radi · ${list.length} predmeta u katalogu.`);
                } catch (e) {
                  notify(e.message, true);
                }
              }}
            >
              Provjeri vezu
            </button>{" "}
            <a href="/test-frontend.html" target="_blank" rel="noreferrer">
              Otvori izvorni testni frontend ↗
            </a>
          </details>
        )}
      </main>
      {toastStack}
    </div>
  );
}
function AuthPage({ register, navigate, onAuth, route }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setError("");
  }, [register]);
  const next = new URLSearchParams(route.split("?")[1]).get("next");
  const switchTo = (url) =>
    navigate(url + (next ? "?next=" + encodeURIComponent(safeNext(next)) : ""));
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (register) {
      const invalid =
        usernameError(values.username) ||
        passwordError(values.password) ||
        (values.password !== values.confirmPassword
          ? "Lozinke se ne podudaraju."
          : "");
      if (invalid) {
        setError(invalid);
        return;
      }
    }
    setBusy(true);
    try {
      onAuth(
        await api(register ? "/auth/register" : "/auth/login", {
          method: "POST",
          body: register
            ? {
                username: values.username,
                email: values.email,
                password: values.password,
                petName: values.petName,
              }
            : values,
        }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function google(credential) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      onAuth(
        await api("/auth/google", { method: "POST", body: { credential } }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-story">
        <Brand />
        <h1>Susret s prijateljem obilježi nagradom!</h1>
        <p>Skeniraj prijateljev QR-kod kako bi svatko dobio keks za macu.</p>
        <CatRoom compact />
      </section>
      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <h2>{register ? "Napravi račun" : "Prijavi se"}</h2>
          <p className="auth-switch">
            {register ? "Već imaš račun?" : "Još nemaš račun?"}{" "}
            <button
              className="text-button"
              onClick={() => switchTo(register ? "/login" : "/register")}
            >
              {register ? "Idi na prijavu" : "Registriraj se"}
            </button>
          </p>
          <div className="notice">
            <ShieldCheck size={22} />
            <p>
              Unpinned je studentski eksperiment. Spremamo podatke o računu i
              potvrđenim susretima, ne tražimo lokaciju, a račun možeš obrisati
              kad god želiš.{" "}
              <button className="text-button" onClick={() => navigate("/info")}>
                Pročitaj sve o podacima
              </button>
            </p>
          </div>
          <GoogleButton onCredential={google} />
          <div className="divider">
            <span>ili lozinkom</span>
          </div>
          <form onSubmit={submit} key={register ? "register" : "login"}>
            <fieldset disabled={busy}>
              {register ? (
                <>
                  <label>
                    Email adresa
                    <input
                      name="email"
                      type="email"
                      required
                      maxLength={120}
                      autoComplete="email"
                      placeholder="ti@primjer.hr"
                    />
                  </label>
                  <label>
                    Korisničko ime
                    <input
                      name="username"
                      aria-label="Korisničko ime"
                      required
                      minLength={3}
                      maxLength={30}
                      pattern="[A-Za-z0-9_]{3,30}"
                      autoComplete="username"
                      placeholder="npr. maca_123"
                    />
                    <span className="field-hint">
                      3 do 30 znakova: slova A–Z, brojke i _
                    </span>
                  </label>
                </>
              ) : (
                <label>
                  Korisničko ime ili email
                  <input
                    name="usernameOrEmail"
                    required
                    maxLength={120}
                    autoComplete="username"
                    placeholder="Tvoje korisničko ime ili email"
                  />
                </label>
              )}
              <PasswordField
                autoComplete={register ? "new-password" : "current-password"}
                hint={register ? "Najmanje 10 znakova" : ""}
              />
              {register && (
                <>
                  <PasswordField
                    label="Potvrdi lozinku"
                    name="confirmPassword"
                    autoComplete="new-password"
                  />
                  <label>
                    Kako se zove tvoja maca?
                    <input
                      name="petName"
                      maxLength={50}
                      placeholder="Mica (ili ime po tvom izboru)"
                    />
                  </label>
                  <label className="check">
                    <input type="checkbox" name="informed" required />
                    <span>
                      Znam da sudjelujem u studentskom eksperimentu i koje se
                      podatke sprema.
                    </span>
                  </label>
                </>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <button className="primary submit" type="submit">
                {busy
                  ? "Samo trenutak…"
                  : register
                    ? "Napravi račun"
                    : "Prijavi se"}
              </button>
            </fieldset>
          </form>
          {!register && (
            <p className="login-help">
              Račun je napravljen Googleom? Prijavi se Google gumbom. Lozinku
              možeš dodati kasnije, u Mom računu.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
function HomePage({ user, navigate, cookies, treats, onEaten }) {
  return (
    <div className="page-content home">
      <h1>Bok, {user.username}</h1>
      <CatRoom
        name={user.petName}
        decorations={user.equippedDecorations}
        treats={treats}
        onEaten={onEaten}
      />
      <section className="home-side">
        <div className="balance">
          <CookieIcon size={54} />
          <p>
            <b key={cookies}>{cookies}</b>
            <span>{cookieWord(cookies)} za trgovinu</span>
          </p>
        </div>
        <div className="actions">
          <button className="primary" onClick={() => navigate("/qr?skeniraj")}>
            <Camera size={20} /> Skeniraj prijateljev kod
          </button>
          <button className="secondary" onClick={() => navigate("/qr")}>
            <QrCode size={20} /> Pokaži moj kod
          </button>
        </div>
        <p className="muted">
          {user.equippedDecorations.length === 0
            ? `${user.petName} još nema ništa u sobi. Osvojenim keksima možeš joj kupiti igračke i namještaj.`
            : `${user.petName} te čeka i kad napraviš pauzu. Ništa se ne gubi.`}
        </p>
      </section>
    </div>
  );
}
function QrPage({ user, notify, navigate, startScanning }) {
  const [image, setImage] = useState(""),
    [error, setError] = useState(""),
    [code, setCode] = useState(""),
    [scanning, setScanning] = useState(startScanning);
  const [info, setInfo] = useState(null),
    [left, setLeft] = useState(null);
  const working = useRef(false),
    alive = useRef(true);
  const load = useCallback(async (renew) => {
    if (working.current) return;
    working.current = true;
    setError("");
    try {
      const next = renew
        ? await api("/qr/regenerate", { method: "POST" })
        : await api("/qr/info");
      const r = await fetch("/api/qr/image", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!r.ok) throw new Error("QR-kod nije dostupan.");
      const url = URL.createObjectURL(await r.blob());
      if (!alive.current) {
        URL.revokeObjectURL(url);
        return;
      }
      setImage(url);
      setInfo({ ...next, loadedAt: Date.now() });
      setLeft(secondsLeft(next));
    } catch (e) {
      if (alive.current) setError(e.message);
    } finally {
      working.current = false;
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    load(false);
    return () => {
      alive.current = false;
    };
  }, [load]);
  useEffect(() => () => image && URL.revokeObjectURL(image), [image]);
  // Računa se od trenutka učitavanja, pa je točno i nakon zaključanog zaslona.
  useEffect(() => {
    const total = secondsLeft(info);
    if (total === null) return;
    const id = setInterval(
      () =>
        setLeft(
          Math.max(0, total - Math.floor((Date.now() - info.loadedAt) / 1000)),
        ),
      500,
    );
    return () => clearInterval(id);
  }, [info]);
  const expired = left === 0;
  const token = info?.qrCodeToken || user.qrCodeToken;
  const shareUrl = window.location.origin + "/scan/" + token;
  function openCode(e) {
    e.preventDefault();
    const token = scanToken(code);
    if (token) navigate("/scan/" + token);
    else notify("To nije Unpinned poveznica. Treba sadržavati /scan/.", true);
  }
  return (
    <div className="page-content narrow">
      <h1>Susret uživo</h1>
      <p className="muted">
        Dovoljno je da jedno od vas skenira kod onog drugog. Svatko dobiva 3
        keksa.
      </p>
      <div className="tabs" role="group" aria-label="Način potvrde susreta">
        <button aria-pressed={!scanning} onClick={() => setScanning(false)}>
          <QrCode size={20} /> Moj kod
        </button>
        <button aria-pressed={scanning} onClick={() => setScanning(true)}>
          <Camera size={20} /> Skeniraj
        </button>
      </div>
      {scanning ? (
        <section className="qr-card">
          <QrScanner onToken={(token) => navigate("/scan/" + token)} />
          <form onSubmit={openCode}>
            <label>
              Ili zalijepi prijateljevu poveznicu
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                maxLength={500}
              />
            </label>
            <button className="secondary" type="submit">
              Otvori susret
            </button>
          </form>
        </section>
      ) : (
        <section className="qr-card">
          <div className="qr-frame">
            {image && !expired ? (
              <img
                src={image}
                alt={`QR kod za susret s korisnikom ${user.username}`}
                width="260"
                height="260"
              />
            ) : (
              <p role="status">
                {error ||
                  (expired ? "Ovaj kod je istekao." : "Pripremamo QR-kod…")}
              </p>
            )}
          </div>
          {left !== null && (
            <div className="qr-timer">
              <p>
                {expired ? (
                  "Napravi novi kod za susret."
                ) : (
                  <>
                    Kod vrijedi još{" "}
                    <b>
                      {Math.floor(left / 60)}:
                      {String(left % 60).padStart(2, "0")}
                    </b>
                  </>
                )}
              </p>
              <span className="qr-timer-bar" aria-hidden="true">
                <i style={{ width: `${Math.min(100, (left / 120) * 100)}%` }} />
              </span>
              <button
                className={expired ? "primary" : "secondary"}
                onClick={() => load(true)}
              >
                <RefreshCw size={18} /> Novi kod
              </button>
            </div>
          )}
          {error && left === null && (
            <button className="secondary" onClick={() => load(false)}>
              Pokušaj ponovno
            </button>
          )}
          <p>
            Prijatelj bez računa može ga otvoriti običnom kamerom mobitela. Tada
            ti dobivaš 1 keks.
          </p>
          <button
            className="secondary"
            disabled={expired}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareUrl);
                notify("Poveznica je kopirana.");
              } catch {
                notify("Kopiraj poveznicu iz polja ispod.", true);
              }
            }}
          >
            <Copy size={18} /> Kopiraj poveznicu
          </button>
          <input
            className="share-url"
            readOnly
            value={shareUrl}
            aria-label="Poveznica za susret"
          />
        </section>
      )}
      <p className="muted">
        Lokacija se ne traži. S istom osobom susret možeš potvrditi jednom u dva
        sata.
      </p>
    </div>
  );
}
function ScanPage({ token, user, navigate, refresh, onLeaveWaiting }) {
  const [preview, setPreview] = useState(null),
    [error, setError] = useState(""),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false),
    [treats, setTreats] = useState(0),
    [waiting, setWaiting] = useState(null),
    [over, setOver] = useState(false);
  const ownerPetName = preview?.ownerPetName;
  // Čekamo da druga osoba potvrdi susret. `waiting` je stanje keksa prije skeniranja.
  useEffect(() => {
    if (waiting === null) return;
    let stopped = false,
      timer;
    const reward = async (points) => {
      const { cookies } = await refresh();
      const won = points > 0 ? points : cookies - waiting;
      if (stopped || won <= 0) return false;
      setResult({
        ownerPetName,
        scannerPointsAwarded: won,
        scannerNewBalance: cookies,
      });
      setTreats(won);
      setWaiting(null);
      return true;
    };
    const end = (message) => {
      setError(message);
      setOver(true);
      setWaiting(null);
    };
    const poll = async () => {
      try {
        const data = await api("/qr/status/" + token);
        if (stopped) return;
        const status = meetingStatus(data);
        if (status === "approved") {
          if (await reward(data.scannerPointsAwarded)) return;
        } else if (status === "rejected")
          return end("Druga osoba nije potvrdila susret.");
        else if (status === "expired")
          return end("Vrijeme za potvrdu je isteklo. Skeniraj novi kod.");
      } catch (e) {
        if (stopped) return;
        // 410: kod je istekao ili je već iskorišten, pa odlučuje stanje keksa.
        if (e.status === 410 || e.status === 404) {
          if (!(await reward().catch(() => false)) && !stopped) end(e.message);
          return;
        }
      }
      if (!stopped) timer = setTimeout(poll, 2000);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waiting, token, refresh, ownerPetName]);
  useEffect(() => {
    let active = true;
    setError("");
    setOver(false);
    setPreview(null);
    api("/qr/public/" + token)
      .then((p) => {
        if (active) setPreview(p);
      })
      .catch((e) => {
        if (!active) return;
        setError(e.message);
        setOver(true);
      });
    return () => {
      active = false;
    };
  }, [token]);
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      let id = localStorage.getItem("unpinned_guest_device");
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem("unpinned_guest_device", id);
      }
      const r = await api("/qr/scan/" + token, {
        method: "POST",
        body: { guestDeviceId: id },
      });
      if (user && awaitsApproval(r)) {
        setWaiting(user.cookies);
        return;
      }
      setResult(r);
      setTreats(user ? r.scannerPointsAwarded : r.ownerPointsAwarded);
      if (user) refresh().catch(() => {}); // susret je već potvrđen
    } catch (e) {
      setError(e.message);
      if (e.status === 410) setOver(true);
    } finally {
      setBusy(false);
    }
  }
  const next = "?next=" + encodeURIComponent("/scan/" + token);
  const own =
    !!user &&
    (user.qrCodeToken === token || user.username === preview?.ownerUsername);
  const won = result
    ? user
      ? result.scannerPointsAwarded
      : result.ownerPointsAwarded
    : 0;
  const petName = user ? user.petName : preview?.ownerPetName;
  return (
    <main className="scan-page">
      <div className="scan-cat">
        <Cat
          name={petName}
          treats={treats}
          onEaten={(n) => setTreats((t) => Math.max(0, t - n))}
        />
        {petName && <p className="name-plate">{petName}</p>}
      </div>
      {waiting !== null ? (
        <>
          <h1>Još samo potvrda</h1>
          <p role="status">
            {preview.ownerUsername} na svom mobitelu treba potvrditi susret.
            Keksi stižu odmah nakon toga.
          </p>
          <button
            className="secondary"
            onClick={() => {
              onLeaveWaiting();
              navigate("/");
            }}
          >
            Ne čekaj, natrag mojoj maci
          </button>
        </>
      ) : result ? (
        <>
          <h1>Susret je potvrđen!</h1>
          <p className="scan-reward">
            <CookieIcon size={34} />
            {user ? (
              <span>
                <b>{result.scannerNewBalance - treats}</b>{" "}
                {cookieWord(result.scannerNewBalance - treats)}
              </span>
            ) : (
              <span>
                +{won} {cookieWord(won)}
              </span>
            )}
          </p>
          <p>
            {user
              ? `${user.petName} i ${result.ownerPetName} dobile su po ${won} ${cookieWord(won)}.`
              : `Maca ${result.ownerPetName} dobila je ${won} ${cookieWord(won)}. Hvala ti!`}
          </p>
          {user ? (
            <button className="primary" onClick={() => navigate("/")}>
              Natrag mojoj maci
            </button>
          ) : (
            <>
              <button className="primary" onClick={() => navigate("/register")}>
                Želim svoju macu
              </button>
              <p className="muted">
                S računom pri idućem susretu oboje dobivate po 3 keksa.
              </p>
            </>
          )}
        </>
      ) : (
        preview &&
        !over && (
          <>
            <h1>
              {own
                ? "Ovo je tvoj kod"
                : `Družiš se s: ${preview.ownerUsername}?`}
            </h1>
            <p>
              {own
                ? "Pokaži ga prijatelju da ga skenira."
                : user
                  ? "Potvrdi ako ste se našli uživo. Svatko dobiva 3 keksa."
                  : `Potvrdi ako ste se našli uživo. Maca ${preview.ownerPetName} dobiva keks.`}
            </p>
            {own ? (
              <button className="primary" onClick={() => navigate("/qr")}>
                Otvori moj kod
              </button>
            ) : (
              <button className="primary" disabled={busy} onClick={confirm}>
                <Check size={20} />
                {busy
                  ? "Potvrđujemo…"
                  : user
                    ? "Da, družimo se"
                    : "Potvrdi kao gost"}
              </button>
            )}
            {!user && (
              <>
                <button
                  className="secondary"
                  onClick={() => navigate("/login" + next)}
                >
                  Imam račun, prijavi me
                </button>
                <p className="muted">
                  Ovo je studentski eksperiment. Za goste spremamo samo
                  hashiranu oznaku uređaja, bez lokacije.{" "}
                  <button
                    className="text-button"
                    onClick={() => navigate("/info")}
                  >
                    Više o podacima
                  </button>
                </p>
              </>
            )}
          </>
        )
      )}
      {!preview && !error && <p role="status">Učitavanje…</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {over && !result && (
        <button
          className="primary"
          onClick={() => navigate(user ? "/qr?skeniraj" : "/login")}
        >
          {user ? "Skeniraj novi kod" : "Idi na prijavu"}
        </button>
      )}
    </main>
  );
}
function ShopPage({ user, refresh, notify }) {
  const [items, setItems] = useState([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(null);
  const load = useCallback(
    () =>
      api("/shop/decorations")
        .then((list) => setItems(list.map(itemText)))
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  async function purchase(item) {
    setBusy(item.id);
    try {
      if (item.owned) {
        await api(`/shop/my-decorations/${item.id}/toggle`, { method: "PUT" });
        notify(item.equipped ? "Predmet je spremljen." : "Predmet je u sobi.");
      } else {
        await api("/shop/buy/" + item.id, { method: "POST" });
        notify(`${item.name} je sada u tvojoj sobi!`);
      }
      await Promise.all([load(), refresh()]);
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="page-content">
      <div className="page-heading">
        <h1>Trgovina</h1>
        <p className="muted">
          Kupljeni predmeti stoje u sobi. Spremi ih ili vrati kad god želiš.
        </p>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="shop-grid">
        {items.map((item) => (
          <article className="shop-item" key={item.id}>
            <div className="item-art">
              <Decor code={item.code} />
              {item.owned && (
                <span className="owned-tag">
                  <Check size={13} /> Tvoje
                </span>
              )}
            </div>
            <div className="item-info">
              <h2>{item.name}</h2>
              <p>{item.description}</p>
              <div className="item-bottom">
                <span>
                  <CookieIcon size={22} />
                  {item.priceCookies}
                </span>
                <button
                  className={item.owned ? "secondary" : "primary"}
                  disabled={
                    busy !== null ||
                    (!item.owned && user.cookies < item.priceCookies)
                  }
                  onClick={() => purchase(item)}
                >
                  {busy === item.id
                    ? "Trenutak…"
                    : item.owned
                      ? item.equipped
                        ? "Spremi iz sobe"
                        : "Stavi u sobu"
                      : user.cookies < item.priceCookies
                        ? missing(item.priceCookies - user.cookies)
                        : "Kupi"}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
function SettingsPage({ user, setUser, notify, navigate, logout }) {
  const [busy, setBusy] = useState(false),
    [linkPassword, setLinkPassword] = useState("");
  async function renamePet(e) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const petName = new FormData(form).get("petName").trim();
    if (!petName || petName.length > 50) {
      notify("Ime mace mora imati od 1 do 50 znakova.", true);
      return;
    }
    setBusy(true);
    try {
      const updated = await api("/users/me/pet", {
        method: "PUT",
        body: { petName },
      });
      setUser(updated);
      form.elements.petName.value = updated.petName;
      notify("Novo ime mace je spremljeno.");
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function rename(e) {
    e.preventDefault();
    const username = new FormData(e.currentTarget).get("username");
    const error = usernameError(username);
    if (error) {
      notify(error, true);
      return;
    }
    setBusy(true);
    try {
      setUser(
        await api("/auth/username", { method: "PUT", body: { username } }),
      );
      notify(
        "Novo korisničko ime je spremljeno. Za sljedeću prijavu koristi njega ili svoj email.",
      );
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function password(e) {
    e.preventDefault();
    const f = e.currentTarget,
      values = Object.fromEntries(new FormData(f));
    const error =
      passwordError(values.newPassword) ||
      (values.newPassword !== values.confirmPassword
        ? "Lozinke se ne podudaraju."
        : "");
    if (error) {
      notify(error, true);
      return;
    }
    setBusy(true);
    try {
      const r = await api("/auth/password", {
        method: "POST",
        body: {
          currentPassword: values.currentPassword || null,
          newPassword: values.newPassword,
        },
      });
      setUser(r.user);
      f.reset();
      notify("Lozinka je spremljena. Ostale sesije su odjavljene.");
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function removeAccount(e) {
    e.preventDefault();
    const confirmation = new FormData(e.currentTarget).get("confirmation");
    if (!window.confirm("Trajno obrisati račun i sve podatke?")) return;
    setBusy(true);
    try {
      await api("/auth/delete-account", {
        method: "POST",
        body: { confirmation },
      });
      try {
        localStorage.removeItem(fedKey(user.id));
      } catch {
        /* nije spremljeno */
      }
      setUser(null);
      navigate("/login");
      notify("Račun i podaci su obrisani.");
    } catch (e) {
      notify(e.message, true);
      setBusy(false);
    }
  }
  async function link(credential) {
    if (busy) return;
    setBusy(true);
    try {
      setUser(
        await api("/auth/google/link", {
          method: "POST",
          body: { credential, currentPassword: linkPassword },
        }),
      );
      setLinkPassword("");
      notify("Google je povezan. Sada možeš koristiti oba načina prijave.");
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-content">
      <div className="page-heading">
        <h1>Moj račun</h1>
      </div>
      <div className="settings-grid">
        <section className="settings-card">
          <h2>Ime mace</h2>
          <form onSubmit={renamePet}>
            <fieldset disabled={busy}>
              <label>
                Ime mace
                <input
                  name="petName"
                  defaultValue={user.petName}
                  required
                  minLength={1}
                  maxLength={50}
                  autoComplete="off"
                  placeholder="Npr. Luna"
                />
              </label>
              <p className="field-hint">Najviše 50 znakova.</p>
              <button className="primary" type="submit">
                Spremi ime mace <Check size={16} />
              </button>
            </fieldset>
          </form>
        </section>
        <section className="settings-card">
          <h2>Korisničko ime</h2>
          <p className="muted">
            Prijavljuješ se njime ili emailom {user.email}.
          </p>
          <form onSubmit={rename}>
            <fieldset disabled={busy}>
              <label>
                Korisničko ime
                <input
                  name="username"
                  defaultValue={user.username}
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[A-Za-z0-9_]{3,30}"
                />
              </label>
              <p className="field-hint">
                3 do 30 znakova: slova A–Z, brojke i _. Staro ime nakon promjene
                više ne vrijedi za prijavu.
              </p>
              <button className="primary" type="submit">
                Spremi ime <Check size={16} />
              </button>
            </fieldset>
          </form>
        </section>
        <section className="settings-card">
          <h2>
            {user.hasPassword ? "Promijeni lozinku" : "Dodaj prijavu lozinkom"}
          </h2>
          <p className="muted">
            {user.hasPassword
              ? "Za promjenu potvrdi sadašnju lozinku."
              : "Nakon Google prijave možeš postaviti zasebnu lozinku aplikacije. Učini to unutar 10 minuta od prijave."}
          </p>
          <form onSubmit={password}>
            <fieldset disabled={busy}>
              {user.hasPassword && (
                <PasswordField
                  name="currentPassword"
                  label="Trenutačna lozinka"
                />
              )}
              <PasswordField
                name="newPassword"
                label="Nova lozinka"
                autoComplete="new-password"
              />
              <PasswordField
                name="confirmPassword"
                label="Potvrdi novu lozinku"
                autoComplete="new-password"
              />
              <button className="primary" type="submit">
                Spremi lozinku <ShieldCheck size={16} />
              </button>
            </fieldset>
          </form>
        </section>
        <section className="settings-card">
          <h2>Google prijava</h2>
          {user.googleLinked ? (
            <p className="success-message">
              <Check size={19} /> Google je povezan s ovim računom.
            </p>
          ) : (
            <>
              <p className="muted">
                Poveži Google račun s istim emailom. Najprije unesi trenutačnu
                lozinku da potvrdiš vlasništvo.
              </p>
              <label>
                Trenutačna lozinka
                <input
                  type="password"
                  autoComplete="current-password"
                  value={linkPassword}
                  onChange={(e) => setLinkPassword(e.target.value)}
                  maxLength={72}
                />
              </label>
              <GoogleButton onCredential={link} />
            </>
          )}
        </section>
        <section className="settings-card">
          <h2>Podaci i odjava</h2>
          <p className="muted">
            Pogledaj što spremamo i zašto. Zaboravljenu lozinku još ne možemo
            poslati emailom, pa je dobro povezati i Google prijavu.
          </p>
          <div className="actions">
            <button className="secondary" onClick={() => navigate("/info")}>
              <ShieldCheck size={18} /> O eksperimentu i podacima
            </button>
            <button className="secondary" onClick={logout}>
              <LogOut size={18} /> Odjavi me
            </button>
          </div>
        </section>
        <section className="settings-card danger-card">
          <h2>Brisanje računa</h2>
          <p className="muted">
            Trajno briše tvoje podatke, macu, kekse i predmete. Ne može se
            poništiti.
          </p>
          <form onSubmit={removeAccount}>
            <fieldset disabled={busy}>
              {user.hasPassword ? (
                <PasswordField
                  name="confirmation"
                  label="Lozinka za potvrdu brisanja"
                />
              ) : (
                <label>
                  Za potvrdu upiši svoje korisničko ime: {user.username}
                  <input name="confirmation" required autoComplete="off" />
                </label>
              )}
              <button className="danger" type="submit">
                <Trash2 size={18} /> Obriši moj račun
              </button>
            </fieldset>
          </form>
        </section>
      </div>
    </div>
  );
}
