package com.catmeetup.backend.controller;

import com.catmeetup.backend.dto.NotificationResponse;
import com.catmeetup.backend.model.User;
import com.catmeetup.backend.service.AuthService;
import com.catmeetup.backend.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final AuthService authService;

    public NotificationController(NotificationService notificationService, AuthService authService) {
        this.notificationService = notificationService;
        this.authService = authService;
    }

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getAll(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(notificationService.getAll(user));
    }

    /** Frontend moze zvati ovaj endpoint svakih 3-5 sekundi za prikaz pop-up obavijesti o nagradi. */
    @GetMapping("/unread")
    public ResponseEntity<List<NotificationResponse>> getUnread(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return ResponseEntity.ok(notificationService.getUnread(user));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<Map<String, String>> markAsRead(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable Long id) {
        User user = authService.requireAuthenticatedUser(authHeader);
        notificationService.markAsRead(user, id);
        return ResponseEntity.ok(Map.of("message", "Obavijest oznacena kao procitana."));
    }

    @PostMapping("/read-all")
    public ResponseEntity<Map<String, String>> markAllAsRead(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireAuthenticatedUser(authHeader);
        notificationService.markAllAsRead(user);
        return ResponseEntity.ok(Map.of("message", "Sve obavijesti su oznacene kao procitane."));
    }
}
