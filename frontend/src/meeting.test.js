import test from "node:test";
import assert from "node:assert/strict";
import {
  awaitsApproval,
  meetingStatus,
  pendingRequests,
  secondsLeft,
} from "./meeting.js";

test("odbrojavanje postoji samo uz kratkotrajne kodove", () => {
  assert.equal(secondsLeft({ qrCodeToken: "x" }), null);
  assert.equal(secondsLeft({ remainingSeconds: 119.8 }), 119);
  assert.equal(secondsLeft({ remainingSeconds: -3 }), 0);
  const left = secondsLeft({
    expiresAt: new Date(Date.now() + 60500).toISOString(),
  });
  assert.ok(left >= 59 && left <= 60);
});
test("stanje susreta i zahtjevi na čekanju", () => {
  assert.equal(meetingStatus({ status: "PENDING_CONFIRMATION" }), "pending");
  assert.equal(meetingStatus({ status: "APPROVED" }), "approved");
  assert.equal(meetingStatus({ status: "REJECTED" }), "rejected");
  assert.equal(meetingStatus({ status: "EXPIRED" }), "expired");
  assert.deepEqual(
    pendingRequests([{ challengeId: 7, scannerUsername: "marko" }]),
    [{ id: 7, name: "marko" }],
  );
  assert.deepEqual(pendingRequests([]), []);
  assert.equal(awaitsApproval({ scannerPointsAwarded: 0 }), true);
  assert.equal(awaitsApproval({ scannerPointsAwarded: 3 }), false);
});
