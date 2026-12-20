import { useEffect, useRef, useState } from "react";
import { api } from "./api";
let scriptPromise;
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise)
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client?hl=hr";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        scriptPromise = undefined;
        script.remove();
        reject(
          new Error("Google nije dostupan. Provjeri vezu ili koristi lozinku."),
        );
      };
      document.head.appendChild(script);
    });
  return scriptPromise;
}
export default function GoogleButton({ onCredential }) {
  const container = useRef(null),
    callback = useRef(onCredential);
  callback.current = onCredential;
  const [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const config = await api("/auth/config");
        if (!config.googleClientId) {
          setError(
            "Google prijava uskoro. Za sada možeš koristiti email i lozinku.",
          );
          return;
        }
        await loadGoogle();
        const { nonce } = await api("/auth/google/nonce");
        if (cancelled || !container.current) return;
        window.google.accounts.id.initialize({
          client_id: config.googleClientId,
          nonce,
          auto_select: false,
          callback: async ({ credential }) => {
            if (cancelled) return;
            try {
              await callback.current(credential);
            } finally {
              if (!cancelled) setRetry((n) => n + 1);
            }
          },
        });
        container.current.replaceChildren();
        window.google.accounts.id.renderButton(container.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          width: 320,
          locale: "hr",
        });
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    }
    setError("");
    init();
    return () => {
      cancelled = true;
    };
  }, [retry]);
  return (
    <div className="google-section">
      <div ref={container} />
      {error && (
        <>
          <p className="muted small">{error}</p>
          <button
            type="button"
            className="text-button"
            onClick={() => setRetry((n) => n + 1)}
          >
            Pokušaj ponovno
          </button>
        </>
      )}
    </div>
  );
}
