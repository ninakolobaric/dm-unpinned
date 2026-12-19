package com.catmeetup.backend.dto;

import com.catmeetup.backend.model.ScanType;

public record ScanResponse(
        ScanType scanType,
        String ownerUsername,
        String ownerPetName,
        int ownerPointsAwarded,
        int scannerPointsAwarded,
        Integer scannerNewBalance,
        String message,
        String inviteMessage,
        String inviteUrl
) {}
