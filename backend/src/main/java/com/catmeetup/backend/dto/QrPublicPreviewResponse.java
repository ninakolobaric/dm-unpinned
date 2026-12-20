package com.catmeetup.backend.dto;

import com.catmeetup.backend.model.QrChallengeStatus;
import java.time.LocalDateTime;

public record QrPublicPreviewResponse(
        String ownerUsername,
        String ownerPetName,
        String message,
        QrChallengeStatus status,
        LocalDateTime expiresAt,
        long remainingSeconds
) {}
