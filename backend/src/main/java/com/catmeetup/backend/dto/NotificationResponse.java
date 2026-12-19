package com.catmeetup.backend.dto;

import com.catmeetup.backend.model.NotificationType;
import java.time.LocalDateTime;

public record NotificationResponse(
        Long id,
        NotificationType type,
        String message,
        int pointsDelta,
        boolean read,
        LocalDateTime createdAt
) {}
