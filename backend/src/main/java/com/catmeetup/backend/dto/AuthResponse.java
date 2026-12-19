package com.catmeetup.backend.dto;

public record AuthResponse(
        String token,
        UserProfileResponse user
) {}
