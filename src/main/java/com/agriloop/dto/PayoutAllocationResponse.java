package com.agriloop.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PayoutAllocationResponse(
        Long id,
        Long paymentTransactionId,
        Long purchaseRequestId,
        Long transportJobId,
        Long recipientUserId,
        String recipientRole,
        Long amountPaise,
        BigDecimal amountInr,
        String currency,
        String status,
        String notes,
        LocalDateTime createdAt,
        LocalDateTime eligibleAt,
        String residueType,
        Double requestedQuantity,
        String unit,
        String paymentStatus,
        String transportStatus,
        String industryConfirmation) {
}
