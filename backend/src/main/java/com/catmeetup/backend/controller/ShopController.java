package com.catmeetup.backend.controller;

import com.catmeetup.backend.dto.DecorationItemResponse;
import com.catmeetup.backend.dto.PurchaseResponse;
import com.catmeetup.backend.model.User;
import com.catmeetup.backend.service.AuthService;
import com.catmeetup.backend.service.ShopService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/shop")
public class ShopController {

    private final ShopService shopService;
    private final AuthService authService;

    public ShopController(ShopService shopService, AuthService authService) {
        this.shopService = shopService;
        this.authService = authService;
    }

    /** Katalog svih dekoracija (ako je korisnik prijavljen, vraca i owned/equipped statuse). */
    @GetMapping("/decorations")
    public ResponseEntity<List<DecorationItemResponse>> getCatalog(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User userOrNull = authService.resolveOptionalUser(authHeader).orElse(null);
        return ResponseEntity.ok(shopService.getCatalog(userOrNull));
    }

    /** Kupnja dekoracije kolacicima. */
    @PostMapping("/buy/{decorationId}")
    public ResponseEntity<PurchaseResponse> buyDecoration(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable Long decorationId) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(shopService.buyDecoration(user, decorationId));
    }

    /** Sve dekoracije koje je korisnik kupio. */
    @GetMapping("/my-decorations")
    public ResponseEntity<List<DecorationItemResponse>> getMyDecorations(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(shopService.getOwnedDecorations(user));
    }

    /** Ukljucuje/iskljucuje prikaz kupljene dekoracije uz sliku macke. */
    @PutMapping("/my-decorations/{decorationId}/toggle")
    public ResponseEntity<DecorationItemResponse> toggleEquip(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable Long decorationId) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(shopService.toggleEquip(user, decorationId));
    }
}
