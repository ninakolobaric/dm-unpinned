package com.catmeetup.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdatePetNameRequest(
        @NotBlank(message = "Ime macke ne smije biti prazno")
        @Size(min = 1, max = 50, message = "Ime macke mora imati do 50 znakova")
        String petName
) {}
