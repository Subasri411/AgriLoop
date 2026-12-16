package com.agriloop.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.agriloop.model.PaymentTransaction;

public interface PaymentTransactionRepository
        extends JpaRepository<PaymentTransaction, Long> {

    Optional<PaymentTransaction> findByRazorpayOrderId(String razorpayOrderId);

    Optional<PaymentTransaction> findByRazorpayPaymentId(String razorpayPaymentId);

    boolean existsByPurchaseRequestIdAndStatus(Long purchaseRequestId, String status);

    Optional<PaymentTransaction> findTopByPurchaseRequestIdAndStatusOrderByCreatedAtDesc(
            Long purchaseRequestId, String status);

    Optional<PaymentTransaction> findTopByPurchaseRequestIdOrderByCreatedAtDesc(
            Long purchaseRequestId);

    List<PaymentTransaction> findByPurchaseRequestIdOrderByCreatedAtDesc(
            Long purchaseRequestId);

    List<PaymentTransaction> findByIndustryIdOrderByCreatedAtDesc(Long industryId);
}
