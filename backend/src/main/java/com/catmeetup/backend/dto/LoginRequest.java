package com.catmeetup.backend.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "Unesite korisnicko ime ili email")
        String usernameOrEmail,

        @NotBlank(message = "Unesite lozinku")
        String password
) {}
