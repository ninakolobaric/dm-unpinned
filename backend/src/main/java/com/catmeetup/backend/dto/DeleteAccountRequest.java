package com.catmeetup.backend.dto;

import jakarta.validation.constraints.*;

/** Potvrda brisanja: lozinka, ili korisnicko ime ako racun ima samo Google prijavu. */
public record DeleteAccountRequest(@NotBlank @Size(max = 72) String confirmation) {}
