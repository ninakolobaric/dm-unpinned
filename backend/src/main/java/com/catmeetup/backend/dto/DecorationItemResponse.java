package com.catmeetup.backend.dto;

public record DecorationItemResponse(
        Long id,
        String code,
        String name,
        String description,
        String category,
        int priceCookies,
        String imageKey,
        String slotPosition,
        boolean owned,
        boolean equipped
) {}
