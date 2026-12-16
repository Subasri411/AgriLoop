package com.agriloop.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.agriloop.model.PayoutAllocation;

public interface PayoutAllocationRepository
        extends JpaRepository<PayoutAllocation, Long> {

    List<PayoutAllocation> findByPurchaseRequestIdOrderByIdAsc(Long purchaseRequestId);

    List<PayoutAllocation> findByPaymentTransactionIdOrderByIdAsc(Long paymentTransactionId);

    List<PayoutAllocation> findByRecipientUserIdAndRecipientRoleOrderByCreatedAtDesc(
            Long recipientUserId, String recipientRole);

    boolean existsByPaymentTransactionIdAndRecipientRole(
            Long paymentTransactionId, String recipientRole);
}
