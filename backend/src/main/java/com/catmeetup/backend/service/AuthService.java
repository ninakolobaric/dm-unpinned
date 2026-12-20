package com.catmeetup.backend.service;

import com.catmeetup.backend.dto.*;
import com.catmeetup.backend.exception.ApiException;
import com.catmeetup.backend.model.User;
import com.catmeetup.backend.model.UserDecoration;
import com.catmeetup.backend.model.UserSession;
import com.catmeetup.backend.repository.NotificationRepository;
import com.catmeetup.backend.repository.UserDecorationRepository;
import com.catmeetup.backend.repository.UserRepository;
import com.catmeetup.backend.repository.UserSessionRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserSessionRepository sessionRepository;
    private final UserDecorationRepository userDecorationRepository;
    private final NotificationRepository notificationRepository;
    private final QrCodeService qrCodeService;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @Value("${app.auth.session-duration-days:7}")
    private int sessionDurationDays;

    @Value("${app.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl;

    public AuthService(
            UserRepository userRepository,
            UserSessionRepository sessionRepository,
            UserDecorationRepository userDecorationRepository,
            NotificationRepository notificationRepository,
            QrCodeService qrCodeService) {
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.userDecorationRepository = userDecorationRepository;
        this.notificationRepository = notificationRepository;
        this.qrCodeService = qrCodeService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String cleanUsername = req.username().trim().toLowerCase(Locale.ROOT);
        validatePassword(req.password());
        String cleanEmail = req.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
            throw new ApiException(HttpStatus.CONFLICT, "Korisnicko ime je vec zauzeto.");
        }
        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email adresa je vec registrirana.");
        }

        String hash = passwordEncoder.encode(req.password());
        User user = new User(cleanUsername, cleanEmail, hash, req.petName());
        user = userRepository.save(user);

        UserSession session = sessionRepository.save(new UserSession(user, sessionDurationDays));
        return new AuthResponse(session.getToken(), buildUserProfile(user));
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        String identifier = req.usernameOrEmail().trim();

        User user =
                userRepository
                        .findByUsernameIgnoreCase(identifier)
                        .or(() -> userRepository.findByEmailIgnoreCase(identifier))
                        .orElseThrow(
                                () ->
                                        new ApiException(
                                                HttpStatus.UNAUTHORIZED,
                                                "Pogresno korisnicko ime/email ili lozinka."));

        if (!user.isLocalPasswordEnabled()
                || req.password().getBytes(StandardCharsets.UTF_8).length > 72
                || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "Pogresno korisnicko ime/email ili lozinka.");
        }

        UserSession session = sessionRepository.save(new UserSession(user, sessionDurationDays));
        return new AuthResponse(session.getToken(), buildUserProfile(user));
    }

    @Transactional
    public void logout(String authHeader) {
        extractToken(authHeader).ifPresent(sessionRepository::deleteByToken);
    }

    public User requireAuthenticatedUser(String authHeader) {
        return resolveOptionalUser(authHeader)
                .orElseThrow(
                        () ->
                                new ApiException(
                                        HttpStatus.UNAUTHORIZED,
                                        "Potrebna je prijava. Posaljite zaglavlje Authorization:"
                                            + " Bearer <token>."));
    }

    public Optional<User> resolveOptionalUser(String authHeader) {
        Optional<String> tokenOpt = extractToken(authHeader);
        if (tokenOpt.isEmpty()) {
            return Optional.empty();
        }
        Optional<UserSession> sessionOpt = sessionRepository.findByToken(tokenOpt.get());
        if (sessionOpt.isEmpty()) {
            return Optional.empty();
        }
        UserSession session = sessionOpt.get();
        if (session.isExpired()) {
            sessionRepository.delete(session);
            return Optional.empty();
        }
        return Optional.of(session.getUser());
    }

    @Transactional
    public UserProfileResponse updatePetName(User user, String newPetName) {
        user.setPetName(newPetName.trim());
        userRepository.save(user);
        return buildUserProfile(user);
    }

    public UserProfileResponse buildUserProfile(User user) {
        List<DecorationItemResponse> equipped =
                userDecorationRepository.findByUserIdAndEquippedTrue(user.getId()).stream()
                        .map(this::toEquippedDto)
                        .toList();

        long unreadCount = notificationRepository.countByUserIdAndReadFalse(user.getId());
        var activeChallenge = qrCodeService.getOrCreateActiveChallenge(user);
        String activeToken = activeChallenge.getToken();
        String scanUrl = buildScanUrl(activeToken);

        return new UserProfileResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getPetName(),
                user.getCookies(),
                activeToken,
                scanUrl,
                unreadCount,
                user.isLocalPasswordEnabled(),
                user.getGoogleSubject() != null,
                equipped);
    }

    public String buildScanUrl(String qrCodeToken) {
        String base =
                frontendBaseUrl.endsWith("/")
                        ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                        : frontendBaseUrl;
        return base + "/scan/" + qrCodeToken;
    }

    public static void validatePassword(String password) {
        if (password == null
                || password.length() < 10
                || password.length() > 72
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Lozinka mora imati najmanje 10 znakova");
        }
    }

    private DecorationItemResponse toEquippedDto(UserDecoration ud) {
        var d = ud.getDecoration();
        return new DecorationItemResponse(
                d.getId(),
                d.getCode(),
                d.getName(),
                d.getDescription(),
                d.getCategory(),
                d.getPriceCookies(),
                d.getImageKey(),
                d.getSlotPosition(),
                true,
                ud.isEquipped());
    }

    private Optional<String> extractToken(String authHeader) {
        if (authHeader == null || authHeader.isBlank()) {
            return Optional.empty();
        }
        if (authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            return token.isEmpty() ? Optional.empty() : Optional.of(token);
        }
        return Optional.of(authHeader.trim());
    }
}
