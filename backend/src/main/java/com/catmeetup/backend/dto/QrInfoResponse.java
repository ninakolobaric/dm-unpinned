package com.catmeetup.backend.dto;

public record QrInfoResponse(
        String qrCodeToken,
        String scanUrl,
        String qrImageEndpoint
) {}
