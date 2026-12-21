package com.catmeetup.backend.controller;

import com.catmeetup.backend.config.AuthCookies;
import com.catmeetup.backend.dto.*;
import com.catmeetup.backend.exception.ApiException;
import com.catmeetup.backend.service.*;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;

import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    private final AccountService accounts;
    private final GoogleIdentityService google;
    private final AuthCookies cookies;
    private final Map<String, Long> challenges = new ConcurrentHashMap<>();

    public AuthController(
            AuthService auth,
            AccountService accounts,
            GoogleIdentityService google,
            AuthCookies cookies) {
        this.auth = auth;
        this.accounts = accounts;
        this.google = google;
        this.cookies = cookies;
    }

    private AuthResponse signedIn(
            AuthResponse result, HttpServletRequest request, HttpServletResponse response) {
        // Legacy file:// simulator uses Bearer tokens and must not set browser login cookies.
        if (!"null".equals(request.getHeader("Origin"))) cookies.session(response, result.token());
        return result;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest http,
            HttpServletResponse response) {
        return signedIn(auth.register(request), http, response);
    }

    @PostMapping("/login")
    public AuthResponse login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest http,
            HttpServletResponse response) {
        return signedIn(auth.login(request), http, response);
    }

    @PostMapping("/logout")
    public Map<String, String> logout(
            @RequestHeader(value = "Authorization", required = false) String header,
            HttpServletResponse response) {
        auth.logout(header);
        cookies.clear(response, AuthCookies.SESSION);
        return Map.of("message", "Odjavljeni ste.");
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return Map.of("googleClientId", google.clientId());
    }

    @GetMapping("/google/nonce")
    public Map<String, String> nonce(HttpServletResponse response) {
        long now = Instant.now().getEpochSecond();
        challenges.entrySet().removeIf(e -> e.getValue() < now);
        if (challenges.size() >= 10000)
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Pokušajte kasnije.");
        String nonce = UUID.randomUUID().toString() + UUID.randomUUID();
        challenges.put(nonce, now + 300);
        cookies.nonce(response, nonce);
        return Map.of("nonce", nonce);
    }

    private String consumeNonce(HttpServletRequest request, HttpServletResponse response) {
        String nonce = cookies.read(request, AuthCookies.NONCE);
        Long expiry = nonce == null ? null : challenges.remove(nonce);
        cookies.clear(response, AuthCookies.NONCE);
        if (expiry == null || expiry < Instant.now().getEpochSecond())
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "Google prijava je istekla. Pokušajte ponovno.");
        return nonce;
    }

    @PostMapping("/google")
    public AuthResponse google(
            @Valid @RequestBody GoogleLoginRequest request,
            HttpServletRequest http,
            HttpServletResponse response) {
        var identity = google.verify(request.credential(), consumeNonce(http, response));
        return signedIn(accounts.googleLogin(identity), http, response);
    }

    @PostMapping("/google/link")
    public UserProfileResponse link(
            @Valid @RequestBody GoogleLoginRequest request,
            @RequestHeader(value = "Authorization", required = false) String header,
            HttpServletRequest http,
            HttpServletResponse response) {
        var user = auth.requireAuthenticatedUser(header);
        return accounts.linkGoogle(
                user,
                google.verify(request.credential(), consumeNonce(http, response)),
                request.currentPassword());
    }

    @PutMapping("/username")
    public UserProfileResponse rename(
            @Valid @RequestBody UsernameRequest request,
            @RequestHeader(value = "Authorization", required = false) String header) {
        return accounts.rename(auth.requireAuthenticatedUser(header), request.username());
    }

    @PostMapping("/password")
    public AuthResponse password(
            @Valid @RequestBody PasswordRequest request,
            @RequestHeader(value = "Authorization", required = false) String header,
            HttpServletRequest http,
            HttpServletResponse response) {
        return signedIn(
                accounts.password(auth.requireAuthenticatedUser(header), header, request),
                http,
                response);
    }

    @PostMapping("/delete-account")
    public Map<String, String> deleteAccount(
            @Valid @RequestBody DeleteAccountRequest request,
            @RequestHeader(value = "Authorization", required = false) String header,
            HttpServletResponse response) {
        accounts.delete(auth.requireAuthenticatedUser(header), request.confirmation());
        cookies.clear(response, AuthCookies.SESSION);
        return Map.of("message", "Račun je obrisan.");
    }
}
