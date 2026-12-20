package com.catmeetup.backend.service;

import com.catmeetup.backend.exception.ApiException;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class GoogleIdentityService {
    private final GoogleIdTokenVerifier verifier;
    private final String clientId;

    public GoogleIdentityService(@Value("${app.auth.google-client-id:}") String clientId) {
        this.clientId = clientId;
        this.verifier =
                new GoogleIdTokenVerifier.Builder(
                                new NetHttpTransport(), GsonFactory.getDefaultInstance())
                        .setAudience(List.of(clientId))
                        .build();
    }

    public String clientId() {
        return clientId;
    }

    public GoogleIdToken.Payload verify(String credential, String nonce) {
        if (clientId.isBlank())
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE, "Google prijava još nije konfigurirana.");
        try {
            GoogleIdToken token = verifier.verify(credential);
            if (token == null
                    || nonce == null
                    || !nonce.equals(token.getPayload().get("nonce"))
                    || token.getPayload().getSubject() == null
                    || token.getPayload().getSubject().isBlank()
                    || token.getPayload().getEmail() == null
                    || !Boolean.TRUE.equals(token.getPayload().getEmailVerified())) {
                throw new ApiException(
                        HttpStatus.UNAUTHORIZED, "Google prijava nije valjana. Pokušajte ponovno.");
            }
            return token.getPayload();
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "Google prijavu nije moguće potvrditi. Pokušajte ponovno.");
        }
    }
}
