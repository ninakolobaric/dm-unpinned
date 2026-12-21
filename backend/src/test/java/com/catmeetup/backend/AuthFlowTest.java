package com.catmeetup.backend;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.catmeetup.backend.config.AuthCookies;
import com.catmeetup.backend.service.GoogleIdentityService;
import com.fasterxml.jackson.databind.*;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.*;

@SpringBootTest(
        properties = {
            "spring.datasource.url=jdbc:h2:mem:auth_test;DB_CLOSE_DELAY=-1",
            "spring.jpa.hibernate.ddl-auto=create-drop",
            "spring.jpa.show-sql=false"
        })
@AutoConfigureMockMvc
class AuthFlowTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockBean GoogleIdentityService google;
    static final String ORIGIN = "http://localhost:5173", PASSWORD = "Local-test-1234";

    String fresh() {
        return "test_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    JsonNode data(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }

    MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder builder, Object value)
            throws Exception {
        return builder.header("Origin", ORIGIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(value));
    }

    MvcResult register(String name) throws Exception {
        return mvc.perform(
                        body(
                                post("/api/auth/register"),
                                Map.of(
                                        "username",
                                        name,
                                        "email",
                                        name + "@example.com",
                                        "password",
                                        PASSWORD,
                                        "petName",
                                        "Mica")))
                .andExpect(status().isCreated())
                .andReturn();
    }

    Cookie session(MvcResult r) {
        return Objects.requireNonNull(r.getResponse().getCookie(AuthCookies.SESSION));
    }

    Cookie nonce() throws Exception {
        var r = mvc.perform(get("/api/auth/google/nonce")).andExpect(status().isOk()).andReturn();
        return Objects.requireNonNull(r.getResponse().getCookie(AuthCookies.NONCE));
    }

    void identity(String sub, String email) {
        GoogleIdToken.Payload p = new GoogleIdToken.Payload();
        p.setSubject(sub);
        p.setEmail(email);
        p.setEmailVerified(true);
        when(google.verify(eq("fixture"), anyString())).thenReturn(p);
    }

    MvcResult googleLogin() throws Exception {
        return mvc.perform(
                        body(post("/api/auth/google"), Map.of("credential", "fixture"))
                                .cookie(nonce()))
                .andReturn();
    }

    @Test
    void legacyFileSimulatorKeepsBearerLoginWithoutSettingCookies() throws Exception {
        mvc.perform(
                        post("/api/auth/login")
                                .header("Origin", "null")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "usernameOrEmail",
                                                        "ana",
                                                        "password",
                                                        "lozinka123"))))
                .andExpect(status().isOk())
                .andExpect(header().doesNotExist("Set-Cookie"))
                .andExpect(header().doesNotExist("Access-Control-Allow-Credentials"));
    }

    @Test
    void registrationCookieAndValidation() throws Exception {
        var result = register(fresh());
        Cookie c = session(result);
        assertTrue(c.isHttpOnly());
        assertEquals("Lax", c.getAttribute("SameSite"));
        mvc.perform(get("/api/users/me").cookie(c))
                .andExpect(status().isOk())
                .andExpect(jsonPath("hasPassword").value(true));
        mvc.perform(
                        body(
                                post("/api/auth/register"),
                                Map.of(
                                        "username",
                                        "bad name",
                                        "email",
                                        "x@example.com",
                                        "password",
                                        PASSWORD)))
                .andExpect(status().isBadRequest());
        mvc.perform(
                        body(
                                post("/api/auth/register"),
                                Map.of(
                                        "username",
                                        fresh(),
                                        "email",
                                        "x@example.com",
                                        "password",
                                        "🐈".repeat(20))))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void renamedUsernameAndEmailLoginWorkButOldNameDoesNot() throws Exception {
        String old = fresh(), next = fresh();
        var r = register(old);
        Cookie c = session(r);
        mvc.perform(
                        body(
                                        put("/api/auth/username"),
                                        Map.of("username", next.toUpperCase(Locale.ROOT)))
                                .cookie(c))
                .andExpect(status().isOk())
                .andExpect(jsonPath("username").value(next));
        mvc.perform(
                        body(
                                post("/api/auth/login"),
                                Map.of("usernameOrEmail", old, "password", PASSWORD)))
                .andExpect(status().isUnauthorized());
        for (String identifier : List.of(next.toUpperCase(Locale.ROOT), old + "@example.com"))
            mvc.perform(
                            body(
                                    post("/api/auth/login"),
                                    Map.of("usernameOrEmail", identifier, "password", PASSWORD)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("user.id").value(data(r).at("/user/id").asInt()));
        String taken = fresh();
        register(taken);
        mvc.perform(
                        body(
                                        put("/api/auth/username"),
                                        Map.of("username", taken.toUpperCase(Locale.ROOT)))
                                .cookie(c))
                .andExpect(status().isConflict());
    }

    @Test
    void passwordChangeRevokesAllPreviousSessionsAndLogoutRevokesNewOne() throws Exception {
        String name = fresh();
        var r = register(name);
        String old = data(r).get("token").asText();
        Cookie c = session(r);
        mvc.perform(
                        body(
                                        post("/api/auth/password"),
                                        Map.of(
                                                "newPassword",
                                                "Replacement-123",
                                                "currentPassword",
                                                "wrong"))
                                .cookie(c))
                .andExpect(status().isUnauthorized());
        var changed =
                mvc.perform(
                                body(
                                                post("/api/auth/password"),
                                                Map.of(
                                                        "newPassword",
                                                        "Replacement-123",
                                                        "currentPassword",
                                                        PASSWORD))
                                        .cookie(c))
                        .andExpect(status().isOk())
                        .andReturn();
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + old))
                .andExpect(status().isUnauthorized());
        mvc.perform(body(post("/api/auth/logout"), Map.of()).cookie(session(changed)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/users/me").cookie(session(changed)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void csrfAndErrorsAreBounded() throws Exception {
        Cookie c = session(register(fresh()));
        mvc.perform(post("/api/auth/logout").cookie(c).header("Origin", "https://other.example"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/logout").cookie(c)).andExpect(status().isForbidden());
        mvc.perform(get("/"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("error").value("Stranica nije pronađena."));
        mvc.perform(
                        post("/api/auth/login")
                                .header("Origin", ORIGIN)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void googleAccountCanSetPasswordAndKeepSameIdentityAfterRename() throws Exception {
        String name = fresh();
        identity("sub_" + name, name + "@gmail.com");
        var created = googleLogin();
        assertEquals(200, created.getResponse().getStatus());
        JsonNode profile = data(created).get("user");
        assertFalse(profile.get("hasPassword").asBoolean());
        assertTrue(profile.get("googleLinked").asBoolean());
        Cookie c = session(created);
        var password =
                mvc.perform(
                                body(post("/api/auth/password"), Map.of("newPassword", PASSWORD))
                                        .cookie(c))
                        .andExpect(status().isOk())
                        .andReturn();
        String nickname = fresh();
        mvc.perform(
                        body(put("/api/auth/username"), Map.of("username", nickname))
                                .cookie(session(password)))
                .andExpect(status().isOk());
        mvc.perform(
                        body(
                                post("/api/auth/login"),
                                Map.of(
                                        "usernameOrEmail",
                                        name + "@gmail.com",
                                        "password",
                                        PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("user.username").value(nickname));
        assertEquals(profile.get("id"), data(googleLogin()).at("/user/id"));
    }

    @Test
    void sameEmailRequiresProofOfExistingPasswordBeforeGoogleLink() throws Exception {
        String name = fresh();
        var manual = register(name);
        identity("sub_" + name, name + "@example.com");
        assertEquals(409, googleLogin().getResponse().getStatus());
        mvc.perform(
                        body(
                                        post("/api/auth/google/link"),
                                        Map.of("credential", "fixture", "currentPassword", "wrong"))
                                .cookie(session(manual), nonce()))
                .andExpect(status().isUnauthorized());
        mvc.perform(
                        body(
                                        post("/api/auth/google/link"),
                                        Map.of(
                                                "credential",
                                                "fixture",
                                                "currentPassword",
                                                PASSWORD))
                                .cookie(session(manual), nonce()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("googleLinked").value(true));
        assertEquals(data(manual).at("/user/id"), data(googleLogin()).at("/user/id"));
    }

    @Test
    void nonceIsRequiredAndSingleUse() throws Exception {
        String n = fresh();
        identity("sub_" + n, n + "@gmail.com");
        mvc.perform(body(post("/api/auth/google"), Map.of("credential", "fixture")))
                .andExpect(status().isUnauthorized());
        Cookie nonce = nonce();
        mvc.perform(body(post("/api/auth/google"), Map.of("credential", "fixture")).cookie(nonce))
                .andExpect(status().isOk());
        mvc.perform(body(post("/api/auth/google"), Map.of("credential", "fixture")).cookie(nonce))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void cookieSessionsWorkWithExistingQrRewards() throws Exception {
        var a = register(fresh());
        var b = register(fresh());
        String token = data(a).at("/user/qrCodeToken").asText();
        mvc.perform(body(post("/api/qr/scan/" + token), Map.of()).cookie(session(b)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("ownerPointsAwarded").value(3))
                .andExpect(jsonPath("scannerPointsAwarded").value(3));
        mvc.perform(body(post("/api/qr/scan/" + token), Map.of()).cookie(session(b)))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void deletingAccountNeedsPasswordAndRemovesOwnData() throws Exception {
        String name = fresh();
        var a = register(name);
        var b = register(fresh());
        // a skenira b-ov kod, a gost skenira a-ov: pokriva obje veze u scan_logs.
        mvc.perform(
                        body(
                                        post(
                                                "/api/qr/scan/"
                                                        + data(b).at("/user/qrCodeToken").asText()),
                                        Map.of())
                                .cookie(session(a)))
                .andExpect(status().isOk());
        mvc.perform(
                        body(
                                        post(
                                                "/api/qr/scan/"
                                                        + data(a).at("/user/qrCodeToken").asText()),
                                        Map.of("guestDeviceId", fresh())))
                .andExpect(status().isOk());
        mvc.perform(
                        body(post("/api/auth/delete-account"), Map.of("confirmation", "wrong"))
                                .cookie(session(a)))
                .andExpect(status().isUnauthorized());
        mvc.perform(
                        body(post("/api/auth/delete-account"), Map.of("confirmation", PASSWORD))
                                .cookie(session(a)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/users/me").cookie(session(a))).andExpect(status().isUnauthorized());
        mvc.perform(
                        body(
                                post("/api/auth/login"),
                                Map.of("usernameOrEmail", name, "password", PASSWORD)))
                .andExpect(status().isUnauthorized());
        // Prijatelj zadržava svoje kekse i povijest, bez imena obrisanog računa.
        mvc.perform(get("/api/users/me").cookie(session(b)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("cookies").value(3));
        mvc.perform(get("/api/qr/history").cookie(session(b)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].scannerUsername").value("Obrisan račun"));
    }
}
