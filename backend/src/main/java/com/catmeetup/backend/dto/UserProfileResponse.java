package com.catmeetup.backend.dto;

import java.util.List;

public record UserProfileResponse(
        Long id,
        String username,
        String email,
        String petName,
        int cookies,
        String qrCodeToken,
        String qrScanUrl,
        long unreadNotificationsCount,
        List<DecorationItemResponse> equippedDecorations
) {}
