package com.catmeetup.backend.service;

import com.catmeetup.backend.dto.*;
import com.catmeetup.backend.exception.ApiException;
import com.catmeetup.backend.model.*;
import com.catmeetup.backend.repository.NotificationRepository;
import com.catmeetup.backend.repository.QrChallengeRepository;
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
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

@Service
public class QrCodeService {

    private final UserRepository userRepository;
    private final QrChallengeRepository qrChallengeRepository;
    private final ScanLogRepository scanLogRepository;
    private final NotificationRepository notificationRepository;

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

    @Value("${app.qr.challenge-ttl-seconds:120}")
    private int challengeTtlSeconds;

    @Value("${app.qr.confirm-ttl-seconds:60}")
    private int confirmTtlSeconds;

    /**
     * false = kompatibilno s postojecim frontendom bez banera za potvrdu:
     *         kratkotrajni jednokratni QR kod (120s) odmah dodjeljuje +3 boda obojici i trosi se.
     * true  = potpuna obostrana 1-na-1 potvrda (PENDING_OWNER -> /api/qr/pending -> /approve).
     */
    @Value("${app.qr.require-owner-confirmation:false}")
    private boolean requireOwnerConfirmation;

    public QrCodeService(UserRepository userRepository,
                         QrChallengeRepository qrChallengeRepository,
                         ScanLogRepository scanLogRepository,
                         NotificationRepository notificationRepository) {
        this.userRepository = userRepository;
        this.qrChallengeRepository = qrChallengeRepository;
        this.scanLogRepository = scanLogRepository;
        this.notificationRepository = notificationRepository;
    }

    public String buildScanUrl(String token) {
        String base = frontendBaseUrl.endsWith("/")
                ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                : frontendBaseUrl;
        return base + "/scan/" + token;
    }

    /**
     * Vraca vazeci aktivni jednokratni QR challenge (koji vrijedi jos barem 10s),
     * ili automatski kreira novi kratkotrajni kod ako je stari istekao ili iskoristen.
     */
    @Transactional
    public QrChallenge getOrCreateActiveChallenge(User owner) {
        User managedOwner = userRepository.findById(owner.getId()).orElse(owner);
        LocalDateTime now = LocalDateTime.now();
        var existing = qrChallengeRepository
                .findFirstByOwnerUserIdAndStatusAndExpiresAtAfterOrderByCreatedAtDesc(
                        managedOwner.getId(), QrChallengeStatus.ACTIVE, now.plusSeconds(10));
        if (existing.isPresent()) {
            QrChallenge active = existing.get();
            if (!active.getToken().equals(managedOwner.getQrCodeToken())) {
                managedOwner.setQrCodeToken(active.getToken());
                userRepository.save(managedOwner);
            }
            return active;
        }
        return createFreshChallenge(managedOwner);
    }

    @Transactional
    public QrChallenge createFreshChallenge(User owner) {
        User managedOwner = userRepository.findById(owner.getId()).orElse(owner);
        List<QrChallenge> oldActive = qrChallengeRepository
                .findByOwnerUserIdAndStatus(managedOwner.getId(), QrChallengeStatus.ACTIVE);
        for (QrChallenge c : oldActive) {
            c.setStatus(QrChallengeStatus.EXPIRED);
        }
        if (!oldActive.isEmpty()) {
            qrChallengeRepository.saveAll(oldActive);
        }

        QrChallenge fresh = qrChallengeRepository.save(new QrChallenge(managedOwner, challengeTtlSeconds));
        managedOwner.setQrCodeToken(fresh.getToken());
        userRepository.save(managedOwner);
        return fresh;
    }

    @Transactional
    public QrInfoResponse getQrInfo(User user) {
        QrChallenge challenge = getOrCreateActiveChallenge(user);
        return toQrInfo(challenge);
    }

    @Transactional
    public QrInfoResponse regenerateQrToken(User user) {
        QrChallenge fresh = createFreshChallenge(user);
        return toQrInfo(fresh);
    }

    private QrInfoResponse toQrInfo(QrChallenge challenge) {
        long remaining = Math.max(0, Duration.between(LocalDateTime.now(), challenge.getExpiresAt()).getSeconds());
        return new QrInfoResponse(
                challenge.getToken(),
                buildScanUrl(challenge.getToken()),
                "/api/qr/image?t=" + challenge.getToken(),
                challenge.getExpiresAt(),
                remaining
        );
    }

    public byte[] generateQrPng(String content, int width, int height) {
        try {
            QRCodeWriter writer = new QRCodeWriter();
            BitMatrix bitMatrix = writer.encode(content, BarcodeFormat.QR_CODE, width, height);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Nije moguće generirati QR kod.");
        }
    }

    @Transactional
    public QrPublicPreviewResponse getPublicPreview(String qrToken) {
        QrChallenge challenge = findAndValidateActiveOrPending(qrToken);
        User owner = challenge.getOwnerUser();
        LocalDateTime deadline = challenge.getStatus() == QrChallengeStatus.PENDING_OWNER
                ? challenge.getConfirmExpiresAt()
                : challenge.getExpiresAt();
        long remaining = Math.max(0, Duration.between(LocalDateTime.now(), deadline).getSeconds());

        String msg = "Pronašao si korisnika " + owner.getUsername()
                + " i njegovu macu " + owner.getPetName() + "!";
        return new QrPublicPreviewResponse(
                owner.getUsername(),
                owner.getPetName(),
                msg,
                challenge.getStatus(),
                deadline,
                remaining
        );
    }

    /**
     * Glavna logika skeniranja kratkotrajnog jednokratnog QR koda:
     * 1) GOST bez racuna: jednokratno se iskoristi odmah, vlasnik dobiva +1 kolacic.
     * 2) PRIJAVLJENI korisnik (1-na-1):
     *    - ako je app.qr.require-owner-confirmation=false: odmah se jednokratno potvrdi (+3 obojici).
     *    - ako je app.qr.require-owner-confirmation=true: prelazi u PENDING_OWNER i ceka potvrdu vlasnika (60s).
     */
    @Transactional
    public ScanResponse processScan(String qrToken, User scannerOrNull, String guestDeviceId, String clientIp) {
        QrChallenge challenge = findAndValidateActiveOrPending(qrToken);

        if (scannerOrNull != null) {
            User managedScanner = userRepository.findById(scannerOrNull.getId()).orElse(scannerOrNull);
            return handleRegisteredScanRequest(challenge, managedScanner);
        } else {
            return handleGuestScan(challenge, guestDeviceId, clientIp);
        }
    }

    private ScanResponse handleRegisteredScanRequest(QrChallenge challenge, User scanner) {
        User owner = userRepository.findById(challenge.getOwnerUser().getId()).orElse(challenge.getOwnerUser());
        if (owner.getId().equals(scanner.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ne možeš skenirati vlastiti QR kod!");
        }

        if (challenge.getStatus() == QrChallengeStatus.PENDING_OWNER) {
            if (challenge.getScannerUser() != null && challenge.getScannerUser().getId().equals(scanner.getId())) {
                return new ScanResponse(
                        ScanType.REGISTERED_1ON1,
                        owner.getUsername(),
                        owner.getPetName(),
                        0,
                        0,
                        scanner.getCookies(),
                        "Zahtjev je već poslan korisniku " + owner.getUsername()
                                + ". Zamoli ga da potvrdi druženje na svom ekranu.",
                        null,
                        null,
                        QrChallengeStatus.PENDING_OWNER,
                        challenge.getId(),
                        challenge.getConfirmExpiresAt()
                );
            }
            throw new ApiException(HttpStatus.CONFLICT,
                    "Ovaj QR kod trenutno čeka potvrdu drugog susreta. Zatraži novi QR kod.");
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime cooldownThreshold = now.minusMinutes(pairCooldownMinutes);
        if (scanLogRepository.existsRecentPairScan(owner.getId(), scanner.getId(), cooldownThreshold)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Vas dvoje ste već zabilježili druženje nedavno! Pokušajte ponovno za "
                            + pairCooldownMinutes + " minuta.");
        }

        if (!requireOwnerConfirmation) {
            return completeRegisteredMeetup(challenge, owner, scanner, now, false);
        }

        LocalDateTime confirmDeadline = now.plusSeconds(confirmTtlSeconds);
        challenge.setStatus(QrChallengeStatus.PENDING_OWNER);
        challenge.setScannerUser(scanner);
        challenge.setConfirmExpiresAt(confirmDeadline);
        qrChallengeRepository.save(challenge);

        String pendingMsg = "Zahtjev je poslan korisniku " + owner.getUsername()
                + "! Zamoli ga da na svom ekranu potvrdi vaš susret (vrijedi " + confirmTtlSeconds + " s).";

        return new ScanResponse(
                ScanType.REGISTERED_1ON1,
                owner.getUsername(),
                owner.getPetName(),
                0,
                0,
                scanner.getCookies(),
                pendingMsg,
                null,
                null,
                QrChallengeStatus.PENDING_OWNER,
                challenge.getId(),
                confirmDeadline
        );
    }

    private ScanResponse completeRegisteredMeetup(QrChallenge challenge, User owner, User scanner,
                                                  LocalDateTime now, boolean returnOwnerPerspective) {
        owner.addCookies(registeredScanPoints);
        scanner.addCookies(registeredScanPoints);
        userRepository.save(owner);
        userRepository.save(scanner);

        scanLogRepository.save(new ScanLog(
                owner, scanner, null, ScanType.REGISTERED_1ON1, registeredScanPoints, registeredScanPoints
        ));

        String ownerMessage = "Prijatelj " + scanner.getUsername() + " je potvrdio 1-na-1 druženje s tobom! "
                + "Tvoja maca " + owner.getPetName() + " je dobila +" + registeredScanPoints + " keksića!";

        String scannerMessage = "Uspješno potvrđeno 1-na-1 druženje s korisnikom " + owner.getUsername() + "! "
                + "Tvoja maca " + scanner.getPetName() + " je dobila +" + registeredScanPoints + " keksića!";

        challenge.setScannerUser(scanner);
        challenge.setStatus(QrChallengeStatus.COMPLETED);
        challenge.setCompletedAt(now);
        challenge.setOwnerPointsAwarded(registeredScanPoints);
        challenge.setScannerPointsAwarded(registeredScanPoints);
        challenge.setResultMessage(scannerMessage);
        qrChallengeRepository.save(challenge);

        notificationRepository.save(new Notification(
                owner, NotificationType.QR_SCANNED_OWNER, ownerMessage, registeredScanPoints
        ));
        notificationRepository.save(new Notification(
                scanner, NotificationType.QR_SCANNED_SCANNER, scannerMessage, registeredScanPoints
        ));

        // Jednokratni kod je potrosen -> odmah pripremi svjezi QR kod za iduce druzenje
        createFreshChallenge(owner);

        return new ScanResponse(
                ScanType.REGISTERED_1ON1,
                owner.getUsername(),
                owner.getPetName(),
                registeredScanPoints,
                registeredScanPoints,
                returnOwnerPerspective ? owner.getCookies() : scanner.getCookies(),
                returnOwnerPerspective ? ownerMessage : scannerMessage,
                null,
                null,
                QrChallengeStatus.COMPLETED,
                challenge.getId(),
                null
        );
    }

    /** Vlasnik dohvaca sve aktivne 1-na-1 zahtjeve koji cekaju njegovu potvrdu. */
    @Transactional
    public List<PendingConfirmationResponse> getPendingConfirmations(User owner) {
        LocalDateTime now = LocalDateTime.now();
        List<QrChallenge> pending = qrChallengeRepository
                .findByOwnerUserIdAndStatusOrderByCreatedAtDesc(owner.getId(), QrChallengeStatus.PENDING_OWNER);

        List<PendingConfirmationResponse> activeList = new ArrayList<>();
        for (QrChallenge c : pending) {
            if (c.getConfirmExpiresAt() == null || now.isAfter(c.getConfirmExpiresAt())) {
                c.setStatus(QrChallengeStatus.EXPIRED);
                c.setResultMessage("Vrijeme za potvrdu susreta je isteklo.");
                qrChallengeRepository.save(c);
            } else if (c.getScannerUser() != null) {
                long remaining = Math.max(0, Duration.between(now, c.getConfirmExpiresAt()).getSeconds());
                activeList.add(new PendingConfirmationResponse(
                        c.getId(),
                        c.getToken(),
                        c.getScannerUser().getUsername(),
                        c.getScannerUser().getPetName(),
                        registeredScanPoints,
                        c.getConfirmExpiresAt(),
                        remaining
                ));
            }
        }
        return activeList;
    }

    /** Vlasnik potvrdjuje 1-na-1 susret -> dodjeljuje se +3 kolacica obojici i kod postaje iskoristen. */
    @Transactional
    public ScanResponse approvePendingChallenge(User owner, Long challengeId) {
        QrChallenge challenge = qrChallengeRepository.findByIdAndOwnerUserId(challengeId, owner.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Zahtjev za potvrdu nije pronađen."));

        if (challenge.getStatus() != QrChallengeStatus.PENDING_OWNER || challenge.getScannerUser() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Ovaj zahtjev više nije aktivan.");
        }

        LocalDateTime now = LocalDateTime.now();
        if (challenge.getConfirmExpiresAt() == null || now.isAfter(challenge.getConfirmExpiresAt())) {
            challenge.setStatus(QrChallengeStatus.EXPIRED);
            challenge.setResultMessage("Vrijeme za potvrdu susreta je isteklo.");
            qrChallengeRepository.save(challenge);
            throw new ApiException(HttpStatus.GONE, "Vrijeme za potvrdu ovog susreta je isteklo.");
        }

        User managedOwner = userRepository.findById(owner.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Korisnik više ne postoji."));
        User managedScanner = userRepository.findById(challenge.getScannerUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Korisnik više ne postoji."));

        LocalDateTime cooldownThreshold = now.minusMinutes(pairCooldownMinutes);
        if (scanLogRepository.existsRecentPairScan(managedOwner.getId(), managedScanner.getId(), cooldownThreshold)) {
            challenge.setStatus(QrChallengeStatus.REJECTED);
            challenge.setResultMessage("Vas dvoje ste već zabilježili druženje nedavno.");
            qrChallengeRepository.save(challenge);
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Vas dvoje ste već zabilježili druženje nedavno! Pokušajte ponovno za "
                            + pairCooldownMinutes + " minuta.");
        }

        return completeRegisteredMeetup(challenge, managedOwner, managedScanner, now, true);
    }

    /** Vlasnik odbija 1-na-1 zahtjev (npr. ako ga je netko pokusao skenirati na daljinu). */
    @Transactional
    public void rejectPendingChallenge(User owner, Long challengeId) {
        QrChallenge challenge = qrChallengeRepository.findByIdAndOwnerUserId(challengeId, owner.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Zahtjev za potvrdu nije pronađen."));

        if (challenge.getStatus() != QrChallengeStatus.PENDING_OWNER) {
            throw new ApiException(HttpStatus.CONFLICT, "Ovaj zahtjev više nije aktivan.");
        }

        challenge.setStatus(QrChallengeStatus.REJECTED);
        challenge.setCompletedAt(LocalDateTime.now());
        challenge.setResultMessage("Korisnik " + owner.getUsername() + " nije potvrdio ovaj susret.");
        qrChallengeRepository.save(challenge);

        createFreshChallenge(owner);
    }

    /** Prijatelj koji ceka potvrdu provjerava je li vlasnik prihvatio/odbio susret. */
    @Transactional
    public ChallengeStatusResponse getChallengeStatus(String qrToken, User requester) {
        QrChallenge challenge = qrChallengeRepository.findByToken(qrToken)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "QR kod nije pronađen."));

        boolean isOwner = challenge.getOwnerUser().getId().equals(requester.getId());
        boolean isScanner = challenge.getScannerUser() != null
                && challenge.getScannerUser().getId().equals(requester.getId());
        if (!isOwner && !isScanner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Nemaš pristup statusu ovog susreta.");
        }

        LocalDateTime now = LocalDateTime.now();
        if (challenge.getStatus() == QrChallengeStatus.PENDING_OWNER
                && (challenge.getConfirmExpiresAt() == null || now.isAfter(challenge.getConfirmExpiresAt()))) {
            challenge.setStatus(QrChallengeStatus.EXPIRED);
            challenge.setResultMessage("Vrijeme za potvrdu je isteklo. Zatraži novi QR kod uživo.");
            qrChallengeRepository.save(challenge);
        } else if (challenge.getStatus() == QrChallengeStatus.ACTIVE && now.isAfter(challenge.getExpiresAt())) {
            challenge.setStatus(QrChallengeStatus.EXPIRED);
            challenge.setResultMessage("QR kod je istekao.");
            qrChallengeRepository.save(challenge);
        }

        long remaining = 0;
        if (challenge.getStatus() == QrChallengeStatus.PENDING_OWNER && challenge.getConfirmExpiresAt() != null) {
            remaining = Math.max(0, Duration.between(now, challenge.getConfirmExpiresAt()).getSeconds());
        } else if (challenge.getStatus() == QrChallengeStatus.ACTIVE) {
            remaining = Math.max(0, Duration.between(now, challenge.getExpiresAt()).getSeconds());
        }

        Integer scannerBalance = challenge.getScannerUser() != null ? challenge.getScannerUser().getCookies() : null;
        return new ChallengeStatusResponse(
                challenge.getId(),
                challenge.getStatus(),
                challenge.getOwnerUser().getUsername(),
                challenge.getOwnerUser().getPetName(),
                challenge.getOwnerPointsAwarded(),
                challenge.getScannerPointsAwarded(),
                scannerBalance,
                challenge.getResultMessage(),
                remaining
        );
    }

    private ScanResponse handleGuestScan(QrChallenge challenge, String guestDeviceId, String clientIp) {
        if (challenge.getStatus() == QrChallengeStatus.PENDING_OWNER) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Ovaj QR kod trenutno čeka potvrdu drugog susreta. Zatraži novi QR kod.");
        }

        User owner = userRepository.findById(challenge.getOwnerUser().getId()).orElse(challenge.getOwnerUser());
        String rawFingerprint = (guestDeviceId != null && !guestDeviceId.isBlank())
                ? "DEV:" + guestDeviceId.trim()
                : "IP:" + (clientIp == null ? "unknown" : clientIp);
        String hashedFingerprint = sha256(rawFingerprint);

        LocalDateTime guestThreshold = LocalDateTime.now().minusMinutes(guestCooldownMinutes);
        if (scanLogRepository.existsByOwnerUserIdAndGuestFingerprintAndScannedAtAfter(
                owner.getId(), hashedFingerprint, guestThreshold)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Već si nedavno skenirao QR kod ovog korisnika. Hvala na druženju!");
        }

        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        long todayGuestScans = scanLogRepository.countByOwnerUserIdAndScanTypeAndScannedAtAfter(
                owner.getId(), ScanType.GUEST, startOfDay);
        if (todayGuestScans >= maxDailyGuestScans) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Korisnik " + owner.getUsername() + " je dosegnuo dnevni limit gost-skeniranja. "
                            + "Prijavi se za 1-na-1 bodove bez ovog ograničenja!");
        }

        owner.addCookies(guestScanPoints);
        userRepository.save(owner);

        // Jednokratna potrosnja koda
        LocalDateTime now = LocalDateTime.now();
        challenge.setStatus(QrChallengeStatus.COMPLETED);
        challenge.setCompletedAt(now);
        challenge.setOwnerPointsAwarded(guestScanPoints);
        challenge.setScannerPointsAwarded(0);
        qrChallengeRepository.save(challenge);

        scanLogRepository.save(new ScanLog(
                owner, null, hashedFingerprint, ScanType.GUEST, guestScanPoints, 0
        ));

        String ownerMessage = "Prijatelj uživo je skenirao tvoj QR kod! "
                + "Tvoja maca " + owner.getPetName() + " je osvojila +" + guestScanPoints + " keksić!";

        notificationRepository.save(new Notification(
                owner, NotificationType.QR_SCANNED_OWNER, ownerMessage, guestScanPoints
        ));

        // Odmah pripremi novi jednokratni QR kod vlasniku
        createFreshChallenge(owner);

        String guestMessage = "Hvala na druženju! Korisnik " + owner.getUsername()
                + " je upravo dobio +" + guestScanPoints + " keksić za svoju macu " + owner.getPetName() + ".";

        String inviteMessage = "Želiš i ti svoju virtualnu macu? Registriraj se besplatno — "
                + "pri idućem 1-na-1 druženju oboje dobivate čak +" + registeredScanPoints + " keksića!";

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
                inviteUrl,
                QrChallengeStatus.COMPLETED,
                challenge.getId(),
                null
        );
    }

    private QrChallenge findAndValidateActiveOrPending(String qrToken) {
        QrChallenge challenge = qrChallengeRepository.findByToken(qrToken)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                        "QR kod nije pronađen ili više nije važeći."));

        LocalDateTime now = LocalDateTime.now();
        if (challenge.getStatus() == QrChallengeStatus.COMPLETED) {
            throw new ApiException(HttpStatus.GONE,
                    "Ovaj jednokratni QR kod je već iskorišten. Zatraži novi kod uživo.");
        }
        if (challenge.getStatus() == QrChallengeStatus.REJECTED) {
            throw new ApiException(HttpStatus.GONE,
                    "Ovaj zahtjev za druženje je odbijen. Zatraži novi QR kod.");
        }
        if (challenge.getStatus() == QrChallengeStatus.EXPIRED) {
            throw new ApiException(HttpStatus.GONE,
                    "Ovaj QR kod je istekao. Zatraži svježi kod uživo.");
        }
        if (challenge.getStatus() == QrChallengeStatus.ACTIVE && now.isAfter(challenge.getExpiresAt())) {
            challenge.setStatus(QrChallengeStatus.EXPIRED);
            qrChallengeRepository.save(challenge);
            throw new ApiException(HttpStatus.GONE,
                    "Ovaj QR kod je istekao (vrijedi " + challengeTtlSeconds + " s). Zatraži svježi kod uživo.");
        }
        if (challenge.getStatus() == QrChallengeStatus.PENDING_OWNER
                && (challenge.getConfirmExpiresAt() == null || now.isAfter(challenge.getConfirmExpiresAt()))) {
            challenge.setStatus(QrChallengeStatus.EXPIRED);
            qrChallengeRepository.save(challenge);
            throw new ApiException(HttpStatus.GONE,
                    "Vrijeme za potvrdu ovog QR koda je isteklo. Zatraži novi kod uživo.");
        }
        return challenge;
    }

    public List<ScanHistoryItemResponse> getHistoryForUser(User user) {
        return scanLogRepository
                .findTop20ByOwnerUserIdOrScannerUserIdOrderByScannedAtDesc(user.getId(), user.getId())
                .stream()
                .map(s -> new ScanHistoryItemResponse(
                        s.getId(),
                        s.getScanType(),
                        s.getOwnerUser().getUsername(),
                        s.getScannerUser() != null ? s.getScannerUser().getUsername() : "Gost (bez računa)",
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
