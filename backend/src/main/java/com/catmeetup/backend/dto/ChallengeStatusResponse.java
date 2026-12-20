package com.catmeetup.backend.dto;

import com.catmeetup.backend.model.QrChallengeStatus;

public record ChallengeStatusResponse(
        Long challengeId,
        QrChallengeStatus status,
        String ownerUsername,
        String ownerPetName,
        int ownerPointsAwarded,
        int scannerPointsAwarded,
        Integer scannerNewBalance,
        String message,
        long remainingSeconds
) {}
