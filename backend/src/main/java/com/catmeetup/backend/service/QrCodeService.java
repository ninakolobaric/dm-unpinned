package com.catmeetup.backend.service;

import com.catmeetup.backend.dto.*;
import com.catmeetup.backend.exception.ApiException;
import com.catmeetup.backend.model.*;
import com.catmeetup.backend.repository.NotificationRepository;
import com.catmeetup.backend.repository.ScanLogRepository;
import com.catmeetup.backend.repository.UserRepository;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class QrCodeService {

    private final UserRepository userRepository;
    private final ScanLogRepository scanLogRepository;
    private final NotificationRepository notificationRepository;
    private final AuthService authService;

    @Value("${app.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl;

    @Value("${app.rewards.guest-scan-points:1}")
    private int guestScanPoints;

    @Value("${app.rewards.registered-scan-points:3}")
    private int registeredScanPoints;

    @Value("${app.rewards.pair-cooldown-minutes:120}")
    private int pairCooldownMinutes;

    @Value("${app.rewards.guest-cooldown-minutes:60}")
    private int guestCooldownMinutes;

    @Value("${app.rewards.max-daily-guest-scans:10}")
    private int maxDailyGuestScans;

    public QrCodeService(UserRepository userRepository,
                         ScanLogRepository scanLogRepository,
                         NotificationRepository notificationRepository,
                         AuthService authService) {
        this.userRepository = userRepository;
        this.scanLogRepository = scanLogRepository;
        this.notificationRepository = notificationRepository;
        this.authService = authService;
    }

    public QrInfoResponse getQrInfo(User user) {
        return new QrInfoResponse(
                user.getQrCodeToken(),
                authService.buildScanUrl(user.getQrCodeToken()),
                "/api/qr/image"
        );
    }

    @Transactional
    public QrInfoResponse regenerateQrToken(User user) {
        user.setQrCodeToken(UUID.randomUUID().toString());
        userRepository.save(user);
        return getQrInfo(user);
    }

    public byte[] generateQrPng(String content, int width, int height) {
        try {
            QRCodeWriter writer = new QRCodeWriter();
            BitMatrix bitMatrix = writer.encode(content, BarcodeFormat.QR_CODE, width, height);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Nije moguce generirati QR kod.");
        }
    }

    public QrPublicPreviewResponse getPublicPreview(String qrToken) {
        User owner = userRepository.findByQrCodeToken(qrToken)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "QR kod nije pronadjen ili vise nije vazeci."));

        String msg = "Pronasao si korisnika " + owner.getUsername() + " i njegovu macku " + owner.getPetName() + "!";
        return new QrPublicPreviewResponse(owner.getUsername(), owner.getPetName(), msg);
    }

    /**
     * Glavna logika skeniranja QR koda.
     * Podrzava dva scenarija:
     * 1) REGISTRIRANI KORISNIK (1-na-1 druzenje): oba korisnika dobivaju jednak broj bodova (veci od gost-skeniranja)
     *    i svaki dobiva razlicitu, personaliziranu poruku.
     * 2) GOST BEZ RACUNA (low-pressure): vlasnik QR koda dobiva bod i obavijest,
     *    a gost dobiva poruku zahvale + pozivnicu za registraciju.
     */
    @Transactional
    public ScanResponse processScan(String qrToken, User scannerOrNull, String guestDeviceId, String clientIp) {
        User owner = userRepository.findByQrCodeToken(qrToken)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "QR kod nije pronadjen ili vise nije vazeci."));

        if (scannerOrNull != null) {
            return handleRegisteredScan(owner, scannerOrNull);
        } else {
            return handleGuestScan(owner, guestDeviceId, clientIp);
        }
    }

    private ScanResponse handleRegisteredScan(User owner, User scanner) {
        if (owner.getId().equals(scanner.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ne mozes skenirati vlastiti QR kod!");
        }

        LocalDateTime cooldownThreshold = LocalDateTime.now().minusMinutes(pairCooldownMinutes);
        if (scanLogRepository.existsRecentPairScan(owner.getId(), scanner.getId(), cooldownThreshold)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Vas dvoje ste vec zabiljezili druzenje nedavno! Pokusajte ponovno za " + pairCooldownMinutes + " minuta.");
        }

        // Oba korisnika dobivaju JEDNAK broj bodova (npr. +3 kolacica)
        owner.addCookies(registeredScanPoints);
        scanner.addCookies(registeredScanPoints);
        userRepository.save(owner);
        userRepository.save(scanner);

        scanLogRepository.save(new ScanLog(
                owner, scanner, null, ScanType.REGISTERED_1ON1, registeredScanPoints, registeredScanPoints
        ));

        // Razlicite poruke za vlasnika QR koda i za korisnika koji je skenirao
        String ownerMessage = "Prijatelj " + scanner.getUsername() + " je skenirao tvoj QR kod! "
                + "Tvoja macka " + owner.getPetName() + " je dobila +" + registeredScanPoints + " kolacica!";

        String scannerMessage = "Uspjesno si skenirao QR kod korisnika " + owner.getUsername() + "! "
                + "Zajednicko 1-na-1 druzenje donijelo ti je +" + registeredScanPoints + " kolacica za macku "
                + scanner.getPetName() + "!";

        notificationRepository.save(new Notification(
                owner, NotificationType.QR_SCANNED_OWNER, ownerMessage, registeredScanPoints
        ));
        notificationRepository.save(new Notification(
                scanner, NotificationType.QR_SCANNED_SCANNER, scannerMessage, registeredScanPoints
        ));

        return new ScanResponse(
                ScanType.REGISTERED_1ON1,
                owner.getUsername(),
                owner.getPetName(),
                registeredScanPoints,
                registeredScanPoints,
                scanner.getCookies(),
                scannerMessage,
                null,
                null
        );
    }

    private ScanResponse handleGuestScan(User owner, String guestDeviceId, String clientIp) {
        String rawFingerprint = (guestDeviceId != null && !guestDeviceId.isBlank())
                ? "DEV:" + guestDeviceId.trim()
                : "IP:" + (clientIp == null ? "unknown" : clientIp);
        String hashedFingerprint = sha256(rawFingerprint);

        // Anti-spam provjera 1: isti gost ne moze skenirati istog korisnika svakih par sekundi
        LocalDateTime guestThreshold = LocalDateTime.now().minusMinutes(guestCooldownMinutes);
        if (scanLogRepository.existsByOwnerUserIdAndGuestFingerprintAndScannedAtAfter(
                owner.getId(), hashedFingerprint, guestThreshold)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Vec si nedavno skenirao ovaj QR kod. Hvala na druzenju!");
        }

        // Anti-spam provjera 2: dnevni limit gost-skeniranja po vlasniku
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        long todayGuestScans = scanLogRepository.countByOwnerUserIdAndScanTypeAndScannedAtAfter(
                owner.getId(), ScanType.GUEST, startOfDay);
        if (todayGuestScans >= maxDailyGuestScans) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Korisnik " + owner.getUsername() + " je dosegnuo dnevni limit gost-skeniranja. "
                            + "Prijavi se za 1-na-1 bodove bez ovog ogranicenja!");
        }

        // Vlasnik dobiva bod (npr. +1 kolacic)
        owner.addCookies(guestScanPoints);
        userRepository.save(owner);

        scanLogRepository.save(new ScanLog(
                owner, null, hashedFingerprint, ScanType.GUEST, guestScanPoints, 0
        ));

        String ownerMessage = "Prijatelj uzivo je skenirao tvoj QR kod! "
                + "Tvoja macka " + owner.getPetName() + " je osvojila +" + guestScanPoints + " kolacic!";

        notificationRepository.save(new Notification(
                owner, NotificationType.QR_SCANNED_OWNER, ownerMessage, guestScanPoints
        ));

        String guestMessage = "Hvala na druzenju! Korisnik " + owner.getUsername()
                + " je upravo dobio +" + guestScanPoints + " kolacic za svoju macku " + owner.getPetName() + ".";

        String inviteMessage = "Zelis i ti svoju virtualnu macku? Registriraj se besplatno — "
                + "pri iducem 1-na-1 druzenju oboje dobivate cak +" + registeredScanPoints + " kolacica!";

        String base = frontendBaseUrl.endsWith("/")
                ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                : frontendBaseUrl;
        String inviteUrl = base + "/register?ref=" + owner.getUsername();

        return new ScanResponse(
                ScanType.GUEST,
                owner.getUsername(),
                owner.getPetName(),
                guestScanPoints,
                0,
                null,
                guestMessage,
                inviteMessage,
                inviteUrl
        );
    }

    public List<ScanHistoryItemResponse> getHistoryForUser(User user) {
        return scanLogRepository
                .findTop20ByOwnerUserIdOrScannerUserIdOrderByScannedAtDesc(user.getId(), user.getId())
                .stream()
                .map(s -> new ScanHistoryItemResponse(
                        s.getId(),
                        s.getScanType(),
                        s.getOwnerUser().getUsername(),
                        s.getScannerUser() != null ? s.getScannerUser().getUsername() : "Gost (bez racuna)",
                        s.getOwnerPointsAwarded(),
                        s.getScannerPointsAwarded(),
                        s.getScannedAt()
                ))
                .toList();
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            return input;
        }
    }
}
