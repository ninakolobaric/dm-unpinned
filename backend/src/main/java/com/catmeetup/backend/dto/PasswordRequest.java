package com.catmeetup.backend.dto;

import jakarta.validation.constraints.*;

public record PasswordRequest(
        @Size(max = 72) String currentPassword,
        @NotBlank @Size(min = 10, max = 72) String newPassword) {}
