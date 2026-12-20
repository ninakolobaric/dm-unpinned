package com.catmeetup.backend.dto;

import jakarta.validation.constraints.*;

public record GoogleLoginRequest(
        @NotBlank @Size(max = 8192) String credential, @Size(max = 72) String currentPassword) {}
