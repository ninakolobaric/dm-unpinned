package com.catmeetup.backend.controller;

import com.catmeetup.backend.dto.*;
import com.catmeetup.backend.model.QrChallenge;
import com.catmeetup.backend.model.User;
import com.catmeetup.backend.service.AuthService;
import com.catmeetup.backend.service.QrCodeService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/qr")
public class QrCodeController {

    private final QrCodeService qrCodeService;
    private final AuthService authService;

    public QrCodeController(QrCodeService qrCodeService, AuthService authService) {
        this.qrCodeService = qrCodeService;
        this.authService = authService;
    }

    /** Vraca aktivni kratkotrajni jednokratni QR token, scan URL i preostalo trajanje. */
    @GetMapping("/info")
    public ResponseEntity<QrInfoResponse> getMyQrInfo(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.getQrInfo(user));
    }

    /** Vraca gotovu PNG sliku aktivnog kratkotrajnog QR koda (300x300 px). */
    @GetMapping(value = "/image", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> getMyQrImage(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        QrChallenge active = qrCodeService.getOrCreateActiveChallenge(user);
        String scanUrl = qrCodeService.buildScanUrl(active.getToken());
        byte[] png = qrCodeService.generateQrPng(scanUrl, 300, 300);
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(png);
    }

    /** Odmah ponistava stari i generira svjezi kratkotrajni QR token. */
    @PostMapping("/regenerate")
    public ResponseEntity<QrInfoResponse> regenerateQr(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.regenerateQrToken(user));
    }

    /** Javni pregled prije potvrde (ne trazi prijavu). */
    @GetMapping("/public/{qrToken}")
    public ResponseEntity<QrPublicPreviewResponse> getPublicPreview(@PathVariable String qrToken) {
        return ResponseEntity.ok(qrCodeService.getPublicPreview(qrToken));
    }

    /**
     * GLAVNI ENDPOINT ZA SKENIRANJE QR KODA.
     * - Gost bez prijave: jednokratno potvrduje odmah (+1 kolacic vlasniku).
     * - Prijavljeni korisnik:
     *   * ako je app.qr.require-owner-confirmation=false: jednokratno potvrduje odmah (+3 obojici).
     *   * ako je app.qr.require-owner-confirmation=true: salje 1-na-1 zahtjev vlasniku (PENDING_OWNER).
     */
    @PostMapping("/scan/{qrToken}")
    public ResponseEntity<ScanResponse> scanQrCode(
            @PathVariable String qrToken,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody(required = false) ScanRequest body,
            HttpServletRequest servletRequest) {

        User scannerOrNull = authService.resolveOptionalUser(authHeader).orElse(null);
        String guestDeviceId = (body != null) ? body.guestDeviceId() : null;
        String clientIp = servletRequest.getRemoteAddr();

        ScanResponse response = qrCodeService.processScan(qrToken, scannerOrNull, guestDeviceId, clientIp);
        return ResponseEntity.ok(response);
    }

    /** Dohvaca aktivne 1-na-1 zahtjeve koji cekaju potvrdu vlasnika QR koda. */
    @GetMapping("/pending")
    public ResponseEntity<List<PendingConfirmationResponse>> getPendingConfirmations(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User owner = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.getPendingConfirmations(owner));
    }

    /** Vlasnik QR koda potvrdjuje 1-na-1 druzenje (dodjeljuje +3 kolacica obojici). */
    @PostMapping("/pending/{challengeId}/approve")
    public ResponseEntity<ScanResponse> approvePending(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable Long challengeId) {
        User owner = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.approvePendingChallenge(owner, challengeId));
    }

    /** Vlasnik QR koda odbija 1-na-1 zahtjev. */
    @PostMapping("/pending/{challengeId}/reject")
    public ResponseEntity<Map<String, String>> rejectPending(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable Long challengeId) {
        User owner = authService.requireAuthenticatedUser(authHeader);
        qrCodeService.rejectPendingChallenge(owner, challengeId);
        return ResponseEntity.ok(Map.of("message", "Zahtjev za druženje je odbijen."));
    }

    /** Prijavljeni skener provjerava status svog 1-na-1 zahtjeva dok ceka potvrdu vlasnika. */
    @GetMapping("/status/{qrToken}")
    public ResponseEntity<ChallengeStatusResponse> getChallengeStatus(
            @PathVariable String qrToken,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User requester = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.getChallengeStatus(qrToken, requester));
    }

    /** Povijest zadnjih 20 druzenja/skeniranja ulogiranog korisnika. */
    @GetMapping("/history")
    public ResponseEntity<List<ScanHistoryItemResponse>> getScanHistory(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.getHistoryForUser(user));
    }
}
