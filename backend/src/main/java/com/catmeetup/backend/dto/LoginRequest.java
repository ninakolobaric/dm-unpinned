package com.catmeetup.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Unesite korisnicko ime ili email") @Size(max = 120)
                String usernameOrEmail,
        @NotBlank(message = "Unesite lozinku") @Size(max = 72) String password) {}
