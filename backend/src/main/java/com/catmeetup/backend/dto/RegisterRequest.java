package com.catmeetup.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Korisnicko ime je obavezno")
        @Size(min = 3, max = 50, message = "Korisnicko ime mora imati izmedju 3 i 50 znakova")
        String username,

        @NotBlank(message = "Email je obavezan")
        @Email(message = "Neispravan format email adrese")
        String email,

        @NotBlank(message = "Lozinka je obavezna")
        @Size(min = 6, max = 100, message = "Lozinka mora imati barem 6 znakova")
        String password,

        @Size(max = 50, message = "Ime ljubimca moze imati najvise 50 znakova")
        String petName
) {}
