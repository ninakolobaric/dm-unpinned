package com.catmeetup.backend.service;

import com.catmeetup.backend.dto.*;
import com.catmeetup.backend.exception.ApiException;
import com.catmeetup.backend.model.*;
import com.catmeetup.backend.repository.*;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.UUID;

@Service
public class AccountService {
    private final UserRepository users;
    private final UserSessionRepository sessions;
    private final UserDecorationRepository decorations;
    private final NotificationRepository notifications;
    private final ScanLogRepository scans;
    private final AuthService auth;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();

    @Value("${app.auth.session-duration-days:7}")
    private int duration;

    public AccountService(
            UserRepository users,
            UserSessionRepository sessions,
            UserDecorationRepository decorations,
            NotificationRepository notifications,
            ScanLogRepository scans,
            AuthService auth) {
        this.users = users;
        this.sessions = sessions;
        this.decorations = decorations;
        this.notifications = notifications;
        this.scans = scans;
        this.auth = auth;
    }

    private boolean matches(String raw, String hash) {
        return raw != null
                && raw.getBytes(StandardCharsets.UTF_8).length <= 72
                && passwords.matches(raw, hash);
    }

    @Transactional
    public AuthResponse googleLogin(GoogleIdToken.Payload identity) {
        User user = users.findByGoogleSubject(identity.getSubject()).orElse(null);
        if (user == null) {
            String email = identity.getEmail().trim().toLowerCase(Locale.ROOT);
            if (email.length() > 120)
                throw new ApiException(HttpStatus.BAD_REQUEST, "Email je predugačak.");
            if (users.existsByEmailIgnoreCase(email)) {
                throw new ApiException(
                        HttpStatus.CONFLICT,
                        "Za ovaj email već postoji račun. Prijavite se lozinkom pa povežite Google"
                            + " u postavkama računa.");
            }
            String nickname;
            do {
                nickname = "maca_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            } while (users.existsByUsernameIgnoreCase(nickname));
            // No usable local password until the owner explicitly sets one after Google login.
            user =
                    new User(
                            nickname,
                            email,
                            passwords.encode(UUID.randomUUID().toString()),
                            "Mica");
            user.setLocalPasswordEnabled(false);
            user.setGoogleSubject(identity.getSubject());
            user = users.saveAndFlush(user);
        }
        UserSession session = sessions.save(new UserSession(user, duration));
        return new AuthResponse(session.getToken(), auth.buildUserProfile(user));
    }

    @Transactional
    public UserProfileResponse linkGoogle(
            User user, GoogleIdToken.Payload identity, String currentPassword) {
        if (!user.isLocalPasswordEnabled()
                || currentPassword == null
                || !matches(currentPassword, user.getPasswordHash()))
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "Za povezivanje potvrdite trenutačnu lozinku.");
        if (!user.getEmail().equalsIgnoreCase(identity.getEmail()))
            throw new ApiException(
                    HttpStatus.CONFLICT, "Odaberite Google račun s istim emailom kao ovaj račun.");
        User other = users.findByGoogleSubject(identity.getSubject()).orElse(null);
        if (other != null && !other.getId().equals(user.getId()))
            throw new ApiException(
                    HttpStatus.CONFLICT, "Google račun je već povezan s drugim računom.");
        if (user.getGoogleSubject() != null
                && !user.getGoogleSubject().equals(identity.getSubject()))
            throw new ApiException(
                    HttpStatus.CONFLICT, "Račun već ima povezanu drugu Google prijavu.");
        user.setGoogleSubject(identity.getSubject());
        users.saveAndFlush(user);
        return auth.buildUserProfile(user);
    }

    @Transactional
    public UserProfileResponse rename(User user, String username) {
        String clean = username.toLowerCase(Locale.ROOT);
        User other = users.findByUsernameIgnoreCase(clean).orElse(null);
        if (other != null && !other.getId().equals(user.getId()))
            throw new ApiException(HttpStatus.CONFLICT, "Korisničko ime je zauzeto.");
        user.setUsername(clean);
        users.saveAndFlush(user);
        return auth.buildUserProfile(user);
    }

    @Transactional
    public AuthResponse password(User user, String authHeader, PasswordRequest request) {
        AuthService.validatePassword(request.newPassword());
        if (user.isLocalPasswordEnabled()) {
            if (request.currentPassword() == null
                    || !matches(request.currentPassword(), user.getPasswordHash()))
                throw new ApiException(
                        HttpStatus.UNAUTHORIZED, "Trenutačna lozinka nije ispravna.");
        } else {
            String token = authHeader == null ? "" : authHeader.replaceFirst("^Bearer ", "").trim();
            UserSession session =
                    sessions.findByToken(token)
                            .orElseThrow(
                                    () ->
                                            new ApiException(
                                                    HttpStatus.UNAUTHORIZED,
                                                    "Prijavite se ponovno."));
            if (user.getGoogleSubject() == null
                    || session.getCreatedAt().isBefore(LocalDateTime.now().minusMinutes(10)))
                throw new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "Za postavljanje lozinke ponovno se prijavite Googleom (unutar 10"
                            + " minuta).");
        }
        user.setPasswordHash(passwords.encode(request.newPassword()));
        user.setLocalPasswordEnabled(true);
        users.save(user);
        sessions.deleteByUserId(user.getId());
        sessions.flush();
        UserSession fresh = sessions.save(new UserSession(user, duration));
        return new AuthResponse(fresh.getToken(), auth.buildUserProfile(user));
    }

    @Transactional
    public void delete(User user, String confirmation) {
        if (user.isLocalPasswordEnabled()) {
            if (!matches(confirmation, user.getPasswordHash()))
                throw new ApiException(
                        HttpStatus.UNAUTHORIZED, "Lozinka nije ispravna. Račun nije obrisan.");
        } else if (!user.getUsername().equalsIgnoreCase(confirmation.trim())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "Korisničko ime se ne podudara. Račun nije obrisan.");
        }
        Long id = user.getId();
        scans.anonymizeScanner(id);
        scans.deleteByOwnerUserId(id);
        notifications.deleteByUserId(id);
        decorations.deleteByUserId(id);
        sessions.deleteByUserId(id);
        users.deleteById(id);
    }
}
