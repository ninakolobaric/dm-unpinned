package com.catmeetup.backend.dto;

import com.catmeetup.backend.model.ScanType;
import java.time.LocalDateTime;

public record ScanHistoryItemResponse(
        Long id,
        ScanType scanType,
        String ownerUsername,
        String scannerUsername,
        int ownerPointsAwarded,
        int scannerPointsAwarded,
        LocalDateTime scannedAt
) {}
