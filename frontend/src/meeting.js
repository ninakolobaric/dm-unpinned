/*
 * Kratkotrajni QR kodovi (120 s) i potvrda susreta druge osobe.
 *
 * Backend grana s tablicom qr_challenges još nije spojena, pa su nazivi polja koji
 * nisu bili navedeni u dogovoru samo ovdje. Ako se razlikuju, promijeni samo ovu datoteku.
 * Bez remainingSeconds/expiresAt sučelje radi po starom: trajni kod i nagrada odmah.
 */

/** Sekunde do isteka koda; null ako backend nema kratkotrajne kodove. */
export function secondsLeft(info) {
  if (Number.isFinite(info?.remainingSeconds))
    return Math.max(0, Math.floor(info.remainingSeconds));
  if (info?.expiresAt) {
    const ms = Date.parse(info.expiresAt) - Date.now();
    if (Number.isFinite(ms)) return Math.max(0, Math.floor(ms / 1000));
  }
  return null;
}

/** Zahtjevi iz GET /qr/pending u obliku { id, name }. */
export function pendingRequests(data) {
  const list = Array.isArray(data) ? data : data ? [data] : [];
  return list
    .map((p) => ({
      id: p.challengeId ?? p.id,
      name: p.scannerUsername ?? p.scannerName ?? p.username ?? "",
    }))
    .filter((p) => p.id !== undefined && p.id !== null);
}

/** Prijavljeni korisnik je skenirao, ali keksi još nisu dodijeljeni. */
export function awaitsApproval(scan) {
  return !(scan.scannerPointsAwarded > 0);
}

/** Odgovor GET /qr/status/{token}: "pending", "approved", "rejected" ili "expired". */
export function meetingStatus(data) {
  const s = String(data?.status ?? data?.state ?? "").toUpperCase();
  // PENDING prvi: "PENDING_CONFIRMATION" sadrži i "CONFIRM".
  if (/PENDING|WAIT|ACTIVE|AWAIT/.test(s)) return "pending";
  if (/REJECT|DECLIN|DENIED/.test(s)) return "rejected";
  if (/EXPIR/.test(s)) return "expired";
  if (/APPROV|CONFIRM|ACCEPT|COMPLET|USED|REWARD/.test(s)) return "approved";
  return "pending";
}
