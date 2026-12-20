package com.catmeetup.backend.dto;

import java.time.LocalDateTime;

public record PendingConfirmationResponse(
        Long challengeId,
        String token,
        String scannerUsername,
        String scannerPetName,
        int pointsEach,
        LocalDateTime confirmExpiresAt,
        long remainingSeconds
) {}
