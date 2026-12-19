package com.catmeetup.backend.dto;

public record QrPublicPreviewResponse(
        String ownerUsername,
        String ownerPetName,
        String message
) {}
