import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { api } from "./api";
import { pendingRequests } from "./meeting";

/** Prozor vlasniku koda: prijatelj je skenirao, a keksi stižu tek nakon potvrde. */
export default function PendingMeeting({ notify, onDecided }) {
  const [request, setRequest] = useState(null),
    [busy, setBusy] = useState(false);
  const dialog = useRef(null),
    decided = useRef(new Set());

  useEffect(() => {
    let stopped = false,
      timer;
    const poll = async () => {
      try {
        const open = pendingRequests(await api("/qr/pending")).filter(
          (p) => !decided.current.has(p.id),
        );
        if (!stopped)
          setRequest((now) =>
            now && open.some((p) => p.id === now.id) ? now : open[0] || null,
          );
      } catch {
        /* prijava i dostupnost backenda provjeravaju se u App.jsx */
      }
      if (!stopped) timer = setTimeout(poll, 3000);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (request && !dialog.current.open) dialog.current.showModal();
    if (!request && dialog.current.open) dialog.current.close();
  }, [request]);

  async function decide(action) {
    setBusy(true);
    try {
      await api(`/qr/pending/${request.id}/${action}`, { method: "POST" });
      if (action === "reject")
        notify("Susret je odbijen. Nitko nije dobio keks.");
      onDecided();
    } catch (e) {
      notify(e.message, true);
    } finally {
      decided.current.add(request.id);
      setRequest(null);
      setBusy(false);
    }
  }
  const name = request?.name || "prijatelj";
  return (
    <dialog
      ref={dialog}
      className="meeting-dialog"
      aria-labelledby="meeting-title"
      onCancel={(e) => e.preventDefault()}
    >
      <h2 id="meeting-title">Druži li se {name} s tobom?</h2>
      <p>
        Tvoj kod je upravo skeniran. Kekse dobivate tek kad potvrdiš susret
        uživo.
      </p>
      <div className="actions">
        <button
          className="primary"
          disabled={busy}
          onClick={() => decide("approve")}
        >
          <Check size={20} /> Da, družimo se
        </button>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => decide("reject")}
        >
          <X size={20} /> Ne, odbij
        </button>
      </div>
    </dialog>
  );
}
