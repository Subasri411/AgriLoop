package com.agriloop.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PaymentSummaryResponse(
        Long purchaseRequestId,
        Long transportJobId,
        String requestStatus,
        String transportStatus,
        Long collectorId,
        boolean transportFeeEstablished,
        BigDecimal residueAmountInr,
        BigDecimal transportFeeInr,
        BigDecimal serviceFeeInr,
        BigDecimal totalAmountInr,
        Long residueAmountPaise,
        Long transportFeePaise,
        Long serviceFeePaise,
        Long totalAmountPaise,
        String currency,
        String paymentProvider,
        String paymentStatus,
        boolean paid,
        boolean canPay,
        Long transactionId,
        String razorpayOrderId,
        String razorpayPaymentId,
        String failureCode,
        String failureReason,
        LocalDateTime paidAt,
        LocalDateTime updatedAt,
        List<PayoutAllocationResponse> payoutAllocations) {
}
