package com.agriloop.dto;

import java.math.BigDecimal;

public record CreatePaymentOrderResponse(
        Long transactionId,
        Long purchaseRequestId,
        Long transportJobId,
        String paymentProvider,
        String razorpayKeyId,
        String razorpayOrderId,
        Long amountPaise,
        String currency,
        BigDecimal residueAmountInr,
        BigDecimal transportFeeInr,
        BigDecimal serviceFeeInr,
        BigDecimal totalAmountInr,
        String prefillName,
        String prefillEmail,
        String prefillPhone) {
}
