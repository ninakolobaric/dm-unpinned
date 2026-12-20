package com.catmeetup.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UsernameRequest(
        @NotBlank
                @Pattern(
                        regexp = "[A-Za-z0-9_]{3,30}",
                        message = "Koristite 3–30 slova A–Z, znamenki ili podvlaka")
                String username) {}
