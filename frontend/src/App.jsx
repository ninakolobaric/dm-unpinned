import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  X,
  QrCode,
  ArrowRight,
  ArrowLeft,
  Cookie,
  PawPrint,
  ShoppingBag,
  House,
  Settings,
  LogOut,
  Check,
  Eye,
  EyeOff,
  Heart,
  ShieldCheck,
  Copy,
  RefreshCw,
  Mail,
  Menu,
} from "lucide-react";
import CatRoom from "./CatRoom";
import GoogleButton from "./GoogleButton";
import { api } from "./api";
import { usernameError, passwordError, safeNext } from "./validation";

const itemIcons = {
  MILK_BOWL: "🥛",
  YARN_BALL: "🧶",
  SCRATCHING_POST: "🪵",
  COZY_BED: "🛏️",
  POTTED_PLANT: "🪴",
  PAW_RUG: "🐾",
  CAT_ARMCHAIR: "🪑",
  WARM_LAMP: "💡",
};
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
      <span className="brand-mark">
        <PawPrint size={22} />
      </span>
      unpinned<span className="brand-dot">.</span>
    </span>
  );
}
function PasswordField({
  label = "Lozinka",
  name = "password",
  autoComplete = "current-password",
  required = true,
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
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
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
        {toast.error ? <ShieldCheck size={19} /> : <Cookie size={19} />}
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
    [panel, setPanel] = useState(false);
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
        for (const n of list)
          if (!seen.current.has(n.id)) {
            seen.current.add(n.id);
            notify(n.message);
          }
        await refresh();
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
        <span className="loading-paw">🐾</span>
        <p>Budimo tvoju macu…</p>
      </div>
    );
  if (startupError)
    return (
      <div className="loading-screen">
        <Brand />
        <h1>Veza se malo odmorila.</h1>
        <p role="alert">{startupError}</p>
        <button className="primary" onClick={boot}>
          Pokušaj ponovno
        </button>
      </div>
    );
  if (scanMatch)
    return (
      <>
        <header className="public-header">
          <Brand />
          <button className="text-button" onClick={() => navigate("/")}>
            {user ? "Moja maca" : "Prijava"} <ArrowRight size={16} />
          </button>
        </header>
        <ScanPage
          token={scanMatch[1]}
          user={user}
          navigate={navigate}
          refresh={refresh}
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
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-label">TVOJ MALI SVIJET</div>
        <nav>
          {[
            ["home", "/", House, "Moja maca"],
            ["qr", "/qr", QrCode, "Druženje uživo"],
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
              {key === "qr" && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <Heart size={20} />
          <p>Druženje po tvojoj mjeri.</p>
          <span>Bez pritiska. Bez obvezne lokacije. Samo lijepi trenuci.</span>
        </div>
        <div className="sidebar-bottom">
          <span className="avatar">
            {user.username.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <b>{user.username}</b>
            <span>Ti i {user.petName}</span>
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
      <main className="workspace">
        <header className="topbar">
          <span className="breadcrumb">
            Tvoj kutak <span>/</span>{" "}
            {
              {
                home: "Moja maca",
                qr: "Druženje uživo",
                shop: "Trgovina",
                settings: "Moj račun",
              }[active]
            }
          </span>
          <div className="topbar-actions">
            <span className="cookie-pill">
              <Cookie size={18} />
              <b>{user.cookies}</b>
              <span>keksića</span>
            </span>
            <button
              className="notification-button"
              aria-label="Otvori obavijesti"
              aria-expanded={panel}
              onClick={openNotifications}
            >
              <Bell size={20} />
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
            <p className="muted small">
              Otvaranjem panela označene su kao pročitane.
            </p>
            {notifications.length === 0 ? (
              <p className="empty">Tvoja maca još nema novosti. 🐾</p>
            ) : (
              notifications.map((n) => (
                <article key={n.id}>
                  <Cookie size={18} />
                  <div>
                    <p>{n.message}</p>
                    <time>{new Date(n.createdAt).toLocaleString("hr-HR")}</time>
                  </div>
                </article>
              ))
            )}
          </section>
        )}
        {active === "home" && <HomePage user={user} navigate={navigate} />}
        {active === "qr" && <QrPage user={user} notify={notify} />}
        {active === "shop" && (
          <ShopPage user={user} refresh={refresh} notify={notify} />
        )}
        {active === "settings" && (
          <SettingsPage user={user} setUser={setUser} notify={notify} />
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
        <div className="auth-intro">
          <span className="eyebrow">MANJE SKROLANJA. VIŠE DRUŽENJA.</span>
          <h1>
            Lijepi trenuci.
            <br />
            Sretna <span>maca.</span>
          </h1>
          <p>
            Malo vremena s prijateljima, malo keksića za macu. Sve u tvom ritmu.
          </p>
        </div>
        <CatRoom compact />
        <div className="auth-note">
          <ShieldCheck size={17} />
          <span>Lokacija je uvijek tvoj izbor.</span>
          <span className="auth-sparkle">✦</span>
        </div>
      </section>
      <section className="auth-form-side">
        <div className="auth-top">
          {register ? "Već imaš račun?" : "Još nemaš račun?"}{" "}
          <button
            className="text-button"
            onClick={() => switchTo(register ? "/login" : "/register")}
          >
            {register ? "Prijavi se" : "Pridruži se"} <ArrowRight size={15} />
          </button>
        </div>
        <div className="auth-form-wrap">
          <span className="mini-paw">
            <PawPrint size={24} />
          </span>
          <span className="eyebrow">TVOJA MACA TE ČEKA</span>
          <h2>
            {register
              ? "Početak jednog prijateljstva."
              : "Lijepo te ponovno vidjeti."}
          </h2>
          <p className="muted">
            {register
              ? "Napravi svoj kutak za druženje."
              : "Prijavi se i zaviri u svoj mali svijet."}
          </p>
          <GoogleButton onCredential={google} />
          <div className="divider">
            <span>ili nastavi emailom</span>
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
                      placeholder="npr. sasha_maca"
                    />
                    <span className="field-hint">
                      3–30 slova A–Z, znamenki ili _ · možeš ga kasnije
                      promijeniti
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
                  <span className="field-hint">
                    Lozinka: najmanje 10 znakova, najviše 72 UTF-8 bajta.
                  </span>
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
                    ? "Stvori moj račun"
                    : "Prijavi se"}
                <ArrowRight size={18} />
              </button>
            </fieldset>
          </form>
          {!register && (
            <p className="login-help">
              Račun je napravljen Googleom? Koristi Google gumb. Za prijavu
              lozinkom najprije je postavi u svom računu.
            </p>
          )}
          <div className="auth-trust">
            <Heart size={15} /> Bez pritiska. Maca će biti tu i nakon pauze.
          </div>
        </div>
        <footer>UNPINNED · VIŠE TRENUTAKA ZAJEDNO</footer>
      </section>
    </div>
  );
}
function HomePage({ user, navigate }) {
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">MALI TRENUTAK ZA TEBE</span>
          <h1>
            Bok, {user.username} <span className="wave">☀</span>
          </h1>
          <p className="muted">
            {user.petName} je sretna što si tu. Što ćemo danas?
          </p>
        </div>
        <span className="soft-tag">
          <span /> U tvom ritmu
        </span>
      </div>
      <div className="home-grid">
        <section className="room-card">
          <div className="section-heading">
            <div>
              <h2>{user.petName}in mali svijet</h2>
              <p className="muted small">Tvoj kutak za male radosti.</p>
            </div>
            <span className="small muted">DOM, SLATKI DOM</span>
          </div>
          <CatRoom name={user.petName} decorations={user.equippedDecorations} />
          <div className="room-footer">
            <span>
              <Heart size={17} /> Uvijek sretna da te vidi.
            </span>
            <button className="text-button" onClick={() => navigate("/shop")}>
              Uredi sobu <ArrowRight size={16} />
            </button>
          </div>
        </section>
        <aside className="home-side">
          <section className="balance-card">
            <span className="eyebrow">TVOJI KEKSIĆI</span>
            <div className="balance-number">
              <Cookie size={34} />
              {user.cookies}
            </div>
            <p>Male nagrade za lijepe trenutke.</p>
            <button className="secondary" onClick={() => navigate("/shop")}>
              Zaviri u trgovinu <ShoppingBag size={16} />
            </button>
          </section>
          <section className="meet-card">
            <span className="round-icon">
              <QrCode size={24} />
            </span>
            <h2>Vidimo se uživo?</h2>
            <p>
              Pokaži svoj QR prijatelju i zabilježite lijep trenutak zajedno.
            </p>
            <button className="primary" onClick={() => navigate("/qr")}>
              Moj QR kod <ArrowRight size={17} />
            </button>
            <span className="small muted">
              Dijeljenje lokacije nije potrebno.
            </span>
          </section>
        </aside>
      </div>
      <div className="bottom-note">
        <span>✦</span>
        <div>
          <b>Prijateljstvo nema dnevnu kvotu.</b>
          <p>Odmori kad želiš. Tvoja maca ne gubi ništa dok te nema.</p>
        </div>
      </div>
    </div>
  );
}
function QrPage({ user, notify }) {
  const [image, setImage] = useState(""),
    [error, setError] = useState(""),
    [code, setCode] = useState("");
  useEffect(() => {
    let url,
      active = true;
    fetch("/api/qr/image", { credentials: "same-origin" })
      .then(async (r) => {
        if (!r.ok) throw new Error("QR kod nije dostupan.");
        return r.blob();
      })
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (active) setImage(url);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [user.qrCodeToken]);
  const shareUrl = window.location.origin + "/scan/" + user.qrCodeToken;
  function openCode(e) {
    e.preventDefault();
    try {
      const url = new URL(code, window.location.origin);
      const match = url.pathname.match(/^\/scan\/([a-zA-Z0-9-]+)$/);
      if (!match) throw new Error();
      window.location.assign("/scan/" + match[1]);
    } catch {
      notify("Unesi poveznicu oblika /scan/… iz prijateljeva QR koda.", true);
    }
  }
  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">MANJE EKRANA, VIŠE ZAJEDNO</span>
          <h1>Jedan kod. Lijep trenutak.</h1>
          <p className="muted">
            Zabilježite susret kad ste zajedno, ako to želite.
          </p>
        </div>
      </div>
      <div className="qr-grid">
        <section className="qr-card">
          <span className="soft-tag">
            {user.username} + {user.petName}
          </span>
          <div className="qr-frame">
            {image ? (
              <img
                src={image}
                alt={`QR kod za susret s korisnikom ${user.username}`}
                width="260"
                height="260"
              />
            ) : (
              <p role="status">{error || "Pripremamo QR kod…"}</p>
            )}
          </div>
          <h2>Pokaži prijatelju ovaj kod</h2>
          <p className="muted">Prijatelj ga može otvoriti kamerom mobitela.</p>
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareUrl);
                notify("Poveznica je kopirana.");
              } catch {
                notify("Kopiraj poveznicu iz polja ispod.", true);
              }
            }}
          >
            <Copy size={16} /> Kopiraj poveznicu
          </button>
          <input
            className="share-url"
            readOnly
            value={shareUrl}
            aria-label="Poveznica za susret"
          />
        </section>
        <section className="steps-card">
          <h2>Kako funkcionira?</h2>
          {[
            ["Pokaži svoj QR", "Prijatelj otvori kod kamerom svog mobitela."],
            [
              "Potvrdite druženje",
              "Na otvorenoj stranici prijatelj potvrđuje susret.",
            ],
            [
              "Mali trenutak, mali keksići",
              "Prijavljeni prijatelji dobivaju po 3 keksića. Kad potvrdi gost, ti dobivaš 1.",
            ],
          ].map(([title, text], i) => (
            <div className="step" key={title}>
              <span>{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
          <div className="privacy-note">
            <ShieldCheck size={22} />
            <p>
              Bez obvezne lokacije. QR potvrda ne provjerava fizičku blizinu.
            </p>
          </div>
          <form onSubmit={openCode}>
            <label>
              Imaš prijateljevu poveznicu?
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Zalijepi /scan/… poveznicu"
                required
                maxLength={500}
              />
            </label>
            <button className="secondary" type="submit">
              Otvori potvrdu <ArrowRight size={16} />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
function ScanPage({ token, user, navigate, refresh }) {
  const [preview, setPreview] = useState(null),
    [error, setError] = useState(""),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setError("");
    setPreview(null);
    api("/qr/public/" + token)
      .then((p) => {
        if (active) setPreview(p);
      })
      .catch((e) => {
        if (active) setError(e.message);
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
      setResult(r);
      if (user) await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const next = "?next=" + encodeURIComponent("/scan/" + token);
  return (
    <main className="scan-page">
      <section className="scan-card">
        <span className="round-icon">
          {result ? <Check size={30} /> : <Heart size={30} />}
        </span>
        <span className="eyebrow">LIJEPO JE BITI ZAJEDNO</span>
        <h1>{result ? "Trenutak je zabilježen!" : "Potvrdimo druženje."}</h1>
        {preview && !result && (
          <p>
            Tu su <b>{preview.ownerUsername}</b> i maca{" "}
            <b>{preview.ownerPetName}</b>. Potvrdi susret ako ste se družili
            uživo.
          </p>
        )}
        {!preview && !error && <p>Učitavanje…</p>}
        {result ? (
          <>
            <p>{result.message}</p>
            <div className="scan-reward">
              <Cookie size={28} /> +
              {user ? result.scannerPointsAwarded : result.ownerPointsAwarded}{" "}
              keksića {user ? "za tvoju macu" : "za prijateljevu macu"}
            </div>
            {!user && (
              <>
                <p>I ti možeš imati svoju macu. Račun nije uvjet za potvrdu.</p>
                <button
                  className="primary"
                  onClick={() => navigate("/register")}
                >
                  Upoznaj svoju macu <ArrowRight size={17} />
                </button>
              </>
            )}
            <button className="text-button" onClick={() => navigate("/")}>
              {user ? "Natrag mojoj maci" : "Na početnu"}{" "}
              <ArrowRight size={16} />
            </button>
          </>
        ) : (
          preview && (
            <>
              <div className="privacy-note">
                <ShieldCheck size={20} />
                <p>Lokacija se ne traži. Potvrda je dobrovoljna.</p>
              </div>
              <button
                className="primary"
                disabled={busy || user?.qrCodeToken === token}
                onClick={confirm}
              >
                {user?.qrCodeToken === token
                  ? "Ovo je tvoj QR kod"
                  : busy
                    ? "Potvrđujemo…"
                    : user
                      ? "Da, družili smo se"
                      : "Potvrdi kao gost"}
                <Check size={18} />
              </button>
              {!user && (
                <button
                  className="text-button"
                  onClick={() => navigate("/login" + next)}
                >
                  Imam račun · prijavi me prije potvrde
                </button>
              )}
            </>
          )
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>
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
        .then(setItems)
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
        notify(item.equipped ? "Predmet je spremljen." : "Predmet je u sobi!");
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
        <div>
          <span className="eyebrow">MALE STVARI, VELIKA RADOST</span>
          <h1>Nešto lijepo za {user.petName}.</h1>
          <p className="muted">
            Uredi mali svijet keksićima iz stvarnog svijeta.
          </p>
        </div>
        <span className="cookie-pill">
          <Cookie size={19} />
          {user.cookies} keksića
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="shop-grid">
        {items.map((item) => (
          <article className="shop-item" key={item.id}>
            <div className="item-art">
              {itemIcons[item.code] || "🧶"}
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
                  <Cookie size={16} />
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
                        ? "Spremi"
                        : "Postavi"
                      : user.cookies < item.priceCookies
                        ? "Još malo keksića"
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
function SettingsPage({ user, setUser, notify }) {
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
        <div>
          <span className="eyebrow">SVE PO TVOME</span>
          <h1>Tvoj račun.</h1>
          <p className="muted">
            Jedna maca, jedan račun — više načina prijave.
          </p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="settings-card">
          <h2>Kako se zove tvoja maca?</h2>
          <p className="muted">
            Ime mace je odvojeno od tvog korisničkog imena. Možeš ga promijeniti
            kad god želiš, bez obzira na način prijave.
          </p>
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
              <p className="field-hint">
                Od 1 do 50 znakova. Tvoj račun, QR kod i keksići ostaju isti.
              </p>
              <button className="primary" type="submit">
                Spremi ime mace <Check size={16} />
              </button>
            </fieldset>
          </form>
        </section>
        <section className="settings-card">
          <h2>Tvoje ime u malom svijetu</h2>
          <p className="muted">Email ostaje isti: {user.email}</p>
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
                3–30 slova A–Z, znamenki ili _. Imena nisu osjetljiva na velika
                slova. Staro ime nakon promjene više nije tvoja prijava.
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
        <section className="settings-card calm-card">
          <Heart size={26} />
          <h2>Uvijek tvoj izbor.</h2>
          <p>
            Dijeljenje lokacije nije obvezno. Pauze ne oduzimaju keksiće i ne
            štete tvojoj maci.
          </p>
          <p className="small muted">
            Zaboravljena lozinka? Ako si povezao Google, prijavi se njime.
            Automatski oporavak emailom još nije dostupan.
          </p>
        </section>
      </div>
    </div>
  );
}
