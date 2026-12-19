package com.catmeetup.backend.controller;

import com.catmeetup.backend.dto.UpdatePetNameRequest;
import com.catmeetup.backend.dto.UserProfileResponse;
import com.catmeetup.backend.model.User;
import com.catmeetup.backend.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final AuthService authService;

    public UserController(AuthService authService) {
        this.authService = authService;
    }

    /**
     * Dohvaca podatke za pocetni ekran ulogiranog korisnika:
     * ljubimac (macka), broj kolacica, QR kod, postavljene dekoracije i broj neprocitanih obavijesti.
     */
    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getMyProfile(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(authService.buildUserProfile(user));
    }

    @PutMapping("/me/pet")
    public ResponseEntity<UserProfileResponse> updatePetName(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody UpdatePetNameRequest request) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(authService.updatePetName(user, request.petName()));
    }
}
