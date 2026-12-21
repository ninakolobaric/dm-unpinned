package com.catmeetup.backend.config;

import jakarta.servlet.*;
import jakarta.servlet.http.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/** Cookie compatibility for the new UI; existing Bearer-based test frontend keeps working. */
@Component
public class ApiSessionFilter extends OncePerRequestFilter {
    private final AuthCookies cookies;
    private final Set<String> origins;
    private final Map<String, Window> limits = new ConcurrentHashMap<>();

    private record Window(long start, int count) {}

    public ApiSessionFilter(
            AuthCookies cookies,
            @Value("${app.frontend.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}")
                    String origins) {
        this.cookies = cookies;
        this.origins = new HashSet<>(Arrays.asList(origins.split(",")));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest r) {
        return !r.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        if (request.getContentLengthLong() > 16384) {
            fail(response, 413, "Zahtjev je prevelik.");
            return;
        }
        String cookie = cookies.read(request, AuthCookies.SESSION);
        String origin = request.getHeader("Origin");
        boolean write = !Set.of("GET", "HEAD", "OPTIONS").contains(request.getMethod());
        // Reject cross-origin writes. Cookie-authenticated writes always require an allowed Origin.
        if (write
                && ((origin != null
                                && !origins.contains(origin)
                                && !("null".equals(origin) && cookie == null))
                        || (cookie != null
                                && origin == null
                                && request.getHeader("Authorization") == null))) {
            fail(response, 403, "Zahtjev nije dopušten s ove stranice.");
            return;
        }
        if (request.getRequestURI().startsWith("/api/auth/")
                && !request.getMethod().equals("OPTIONS")) {
            long now = Instant.now().getEpochSecond();
            if (limits.size() > 10000)
                limits.entrySet().removeIf(e -> now - e.getValue().start() > 600);
            if (limits.size() > 10000) {
                fail(response, 429, "Previše zahtjeva. Pokušajte kasnije.");
                return;
            }
            String category =
                    request.getRequestURI().equals("/api/auth/login") ? "login:" : "auth:";
            Window w =
                    limits.compute(
                            category + request.getRemoteAddr(),
                            (k, old) ->
                                    old == null || now - old.start() > 600
                                            ? new Window(now, 1)
                                            : new Window(old.start(), old.count() + 1));
            if (w.count() > (category.equals("login:") ? 20 : 120)) {
                response.setHeader("Retry-After", "600");
                fail(response, 429, "Previše pokušaja. Pokušajte za 10 minuta.");
                return;
            }
        }
        if (cookie != null && request.getHeader("Authorization") == null) {
            String session = cookie;
            HttpServletRequestWrapper wrapped =
                    new HttpServletRequestWrapper(request) {
                        @Override
                        public String getHeader(String name) {
                            return "Authorization".equalsIgnoreCase(name)
                                    ? "Bearer " + session
                                    : super.getHeader(name);
                        }

                        @Override
                        public Enumeration<String> getHeaders(String name) {
                            return "Authorization".equalsIgnoreCase(name)
                                    ? Collections.enumeration(List.of("Bearer " + session))
                                    : super.getHeaders(name);
                        }

                        @Override
                        public Enumeration<String> getHeaderNames() {
                            var names = Collections.list(super.getHeaderNames());
                            names.add("Authorization");
                            return Collections.enumeration(names);
                        }
                    };
            chain.doFilter(wrapped, response);
        } else chain.doFilter(request, response);
    }

    private void fail(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"status\":" + status + ",\"error\":\"" + message + "\"}");
    }
}
