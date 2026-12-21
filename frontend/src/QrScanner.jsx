import { useEffect, useRef, useState } from "react";
import { scanToken } from "./validation";

function cameraError(error) {
  if (error?.name === "NotAllowedError")
    return "Kamera je blokirana. Dopusti je u postavkama preglednika ili zalijepi poveznicu ispod.";
  if (error?.name === "NotFoundError")
    return "Ovaj uređaj nema kameru. Zalijepi prijateljevu poveznicu ispod.";
  return "Kamera se nije pokrenula. Zatvori druge aplikacije koje je koriste ili zalijepi poveznicu ispod.";
}

/** Slika se obrađuje samo na uređaju; ništa se ne snima i ne šalje. */
export default function QrScanner({ onToken }) {
  const video = useRef(null),
    found = useRef(onToken);
  found.current = onToken;
  const [status, setStatus] = useState("Pokrećemo kameru…"),
    [error, setError] = useState("");

  useEffect(() => {
    let stopped = false,
      stream,
      timer;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "Kamera radi samo na sigurnoj (https) adresi. Zalijepi prijateljevu poveznicu ispod.",
        );
        return;
      }
      try {
        const [{ default: jsQR }, media] = await Promise.all([
          import("jsqr"),
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: "environment" },
          }),
        ]);
        stream = media;
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const el = video.current;
        el.srcObject = stream;
        await el.play();
        setStatus("Usmjeri kameru prema prijateljevu kodu.");
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const read = () => {
          if (stopped) return;
          if (el.videoWidth) {
            const scale = Math.min(
              1,
              640 / Math.max(el.videoWidth, el.videoHeight),
            );
            canvas.width = Math.round(el.videoWidth * scale);
            canvas.height = Math.round(el.videoHeight * scale);
            ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
            const { data, width, height } = ctx.getImageData(
              0,
              0,
              canvas.width,
              canvas.height,
            );
            const code = jsQR(data, width, height, {
              inversionAttempts: "dontInvert",
            });
            const token = code && scanToken(code.data);
            if (token) {
              found.current(token);
              return;
            }
            if (code?.data) setStatus("Ovo nije Unpinned kod. Pokušaj drugi.");
          }
          timer = setTimeout(read, 150);
        };
        read();
      } catch (e) {
        if (!stopped) setError(cameraError(e));
      }
    }
    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error)
    return (
      <p className="form-error" role="alert">
        {error}
      </p>
    );
  return (
    <div className="scanner">
      <video ref={video} muted playsInline aria-label="Slika s kamere" />
      <span className="scanner-frame" />
      <p role="status">{status}</p>
    </div>
  );
}
