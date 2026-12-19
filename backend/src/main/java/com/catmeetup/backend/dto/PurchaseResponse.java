package com.catmeetup.backend.dto;

public record PurchaseResponse(
        String message,
        int remainingCookies,
        DecorationItemResponse purchasedItem
) {}
