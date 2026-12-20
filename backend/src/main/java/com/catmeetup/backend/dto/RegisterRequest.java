package com.catmeetup.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Korisnicko ime je obavezno")
                @Pattern(
                        regexp = "[A-Za-z0-9_]{3,30}",
                        message = "Koristite 3–30 slova A–Z, znamenki ili podvlaka")
                String username,
        @NotBlank(message = "Email je obavezan")
                @Size(max = 120)
                @Email(message = "Neispravan format email adrese")
                String email,
        @NotBlank(message = "Lozinka je obavezna")
                @Size(min = 10, max = 72, message = "Lozinka mora imati 10–72 znaka")
                String password,
        @Size(max = 50, message = "Ime ljubimca moze imati najvise 50 znakova") String petName) {}
