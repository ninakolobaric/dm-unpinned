package com.catmeetup.backend;

import static org.junit.jupiter.api.Assertions.*;

import com.catmeetup.backend.exception.ApiException;
import com.catmeetup.backend.service.GoogleIdentityService;

import org.junit.jupiter.api.Test;

class GoogleIdentityServiceTest {
    @Test
    void disabledConfigurationFailsClosed() {
        var service = new GoogleIdentityService("");
        assertEquals(
                503,
                assertThrows(ApiException.class, () -> service.verify("not-a-token", "nonce"))
                        .getStatus()
                        .value());
    }

    @Test
    void malformedCredentialIsNotAccepted() {
        var service = new GoogleIdentityService("test.apps.googleusercontent.com");
        assertEquals(
                401,
                assertThrows(ApiException.class, () -> service.verify("not-a-token", "nonce"))
                        .getStatus()
                        .value());
    }
}
