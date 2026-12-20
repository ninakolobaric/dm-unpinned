package com.catmeetup.backend.config;

import jakarta.servlet.http.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

@Component
public class AuthCookies {
    public static final String SESSION = "unpinned_session", NONCE = "unpinned_google_nonce";

    @Value("${app.auth.cookie-secure:false}")
    private boolean secure;

    @Value("${app.auth.session-duration-days:7}")
    private int days;

    public void session(HttpServletResponse response, String token) {
        set(response, SESSION, token, days * 86400L);
    }

    public void nonce(HttpServletResponse response, String nonce) {
        set(response, NONCE, nonce, 300);
    }

    public void clear(HttpServletResponse response, String name) {
        set(response, name, "", 0);
    }

    private void set(HttpServletResponse response, String name, String value, long seconds) {
        response.addHeader(
                "Set-Cookie",
                ResponseCookie.from(name, value)
                        .httpOnly(true)
                        .secure(secure)
                        .sameSite("Lax")
                        .path("/api")
                        .maxAge(seconds)
                        .build()
                        .toString());
        response.setHeader("Cache-Control", "no-store");
    }

    public String read(HttpServletRequest request, String name) {
        if (request.getCookies() != null)
            for (Cookie c : request.getCookies()) if (name.equals(c.getName())) return c.getValue();
        return null;
    }
}
