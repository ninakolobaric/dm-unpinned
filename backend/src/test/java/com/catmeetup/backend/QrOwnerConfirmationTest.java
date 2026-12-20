package com.catmeetup.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.catmeetup.backend.config.AuthCookies;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@SpringBootTest(
        properties = {
            "spring.datasource.url=jdbc:h2:mem:qr_confirm_test;DB_CLOSE_DELAY=-1",
            "spring.jpa.hibernate.ddl-auto=create-drop",
            "spring.jpa.show-sql=false",
            "app.qr.require-owner-confirmation=true"
        })
@AutoConfigureMockMvc
class QrOwnerConfirmationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    static final String ORIGIN = "http://localhost:5173";

    private String fresh() {
        return "qr_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    private JsonNode data(MvcResult r) throws Exception {
        return json.readTree(r.getResponse().getContentAsString());
    }

    private MvcResult register(String name) throws Exception {
        return mvc.perform(
                        post("/api/auth/register")
                                .header("Origin", ORIGIN)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        json.writeValueAsString(
                                                Map.of(
                                                        "username", name,
                                                        "email", name + "@example.com",
                                                        "password", "Local-test-1234",
                                                        "petName", "Mica"))))
                .andExpect(status().isCreated())
                .andReturn();
    }

    private Cookie session(MvcResult r) {
        return Objects.requireNonNull(r.getResponse().getCookie(AuthCookies.SESSION));
    }

    @Test
    void twoStepOwnerConfirmationAwardsPointsAndConsumesCode() throws Exception {
        var a = register(fresh());
        var b = register(fresh());
        Cookie sessionA = session(a);
        Cookie sessionB = session(b);
        String token = data(a).at("/user/qrCodeToken").asText();

        var scanRes =
                mvc.perform(
                                post("/api/qr/scan/" + token)
                                        .header("Origin", ORIGIN)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content("{}")
                                        .cookie(sessionB))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("status").value("PENDING_OWNER"))
                        .andExpect(jsonPath("ownerPointsAwarded").value(0))
                        .andExpect(jsonPath("scannerPointsAwarded").value(0))
                        .andReturn();

        long challengeId = data(scanRes).get("challengeId").asLong();

        mvc.perform(get("/api/qr/pending").cookie(sessionA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].challengeId").value(challengeId));

        mvc.perform(
                        post("/api/qr/pending/" + challengeId + "/approve")
                                .header("Origin", ORIGIN)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}")
                                .cookie(sessionA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("status").value("COMPLETED"))
                .andExpect(jsonPath("ownerPointsAwarded").value(3))
                .andExpect(jsonPath("scannerPointsAwarded").value(3));

        mvc.perform(get("/api/qr/status/" + token).cookie(sessionB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("status").value("COMPLETED"))
                .andExpect(jsonPath("scannerPointsAwarded").value(3));

        mvc.perform(
                        post("/api/qr/scan/" + token)
                                .header("Origin", ORIGIN)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}")
                                .cookie(sessionB))
                .andExpect(status().isGone());
    }
}
