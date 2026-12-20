package com.catmeetup.backend.dto;

import java.time.LocalDateTime;

public record QrInfoResponse(
        String qrCodeToken,
        String scanUrl,
        String qrImageEndpoint,
        LocalDateTime expiresAt,
        long remainingSeconds
) {}
