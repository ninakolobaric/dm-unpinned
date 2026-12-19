package com.catmeetup.backend.controller;

import com.catmeetup.backend.dto.*;
import com.catmeetup.backend.model.User;
import com.catmeetup.backend.service.AuthService;
import com.catmeetup.backend.service.QrCodeService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/qr")
public class QrCodeController {

    private final QrCodeService qrCodeService;
    private final AuthService authService;

    public QrCodeController(QrCodeService qrCodeService, AuthService authService) {
        this.qrCodeService = qrCodeService;
        this.authService = authService;
    }

    /** Vraca QR token i URL koji se ugradjuje u QR kod. */
    @GetMapping("/info")
    public ResponseEntity<QrInfoResponse> getMyQrInfo(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.getQrInfo(user));
    }

    /** Vraca gotovu PNG sliku QR koda (300x300 px) za izravan prikaz na frontendu. */
    @GetMapping(value = "/image", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> getMyQrImage(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        String scanUrl = authService.buildScanUrl(user.getQrCodeToken());
        byte[] png = qrCodeService.generateQrPng(scanUrl, 300, 300);
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(png);
    }

    /** Opcionalno: generira novi QR token ako korisnik zeli resetirati stari kod. */
    @PostMapping("/regenerate")
    public ResponseEntity<QrInfoResponse> regenerateQr(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.regenerateQrToken(user));
    }

    /** Javni pregled prije skeniranja (ne trazi prijavu). */
    @GetMapping("/public/{qrToken}")
    public ResponseEntity<QrPublicPreviewResponse> getPublicPreview(@PathVariable String qrToken) {
        return ResponseEntity.ok(qrCodeService.getPublicPreview(qrToken));
    }

    /**
     * GLAVNI ENDPOINT ZA SKENIRANJE QR KODA.
     * Radi i BEZ prijave (gost) i SA prijavom (Authorization: Bearer <token> za 1-na-1 bodove).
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

    /** Povijest zadnjih 20 druzenja/skeniranja ulogiranog korisnika. */
    @GetMapping("/history")
    public ResponseEntity<List<ScanHistoryItemResponse>> getScanHistory(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(qrCodeService.getHistoryForUser(user));
    }
}
