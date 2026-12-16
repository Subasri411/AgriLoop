package com.agriloop.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.agriloop.dto.CreatePaymentOrderRequest;
import com.agriloop.dto.CreatePaymentOrderResponse;
import com.agriloop.dto.DemoPaymentCompleteRequest;
import com.agriloop.dto.PaymentFailureRequest;
import com.agriloop.dto.PaymentSummaryResponse;
import com.agriloop.dto.PayoutAllocationResponse;
import com.agriloop.dto.VerifyPaymentRequest;
import com.agriloop.model.User;
import com.agriloop.service.CurrentUserService;
import com.agriloop.service.PaymentService;
import com.agriloop.service.PaymentService.PaymentException;
import com.agriloop.service.PaymentService.VerificationOutcome;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;
    private final CurrentUserService currentUserService;

    public PaymentController(
            PaymentService paymentService,
            CurrentUserService currentUserService) {
        this.paymentService = paymentService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/config")
    public ResponseEntity<Map<String, Object>> getPublicConfig() {
        return ResponseEntity.ok(paymentService.getPublicPaymentConfig());
    }

    @GetMapping("/industry/{industryId}")
    public ResponseEntity<List<PaymentSummaryResponse>> getIndustryPayments(
            @PathVariable Long industryId) {
        User currentUser = currentUserService.getCurrentUser();
        return ResponseEntity.ok(
                paymentService.getIndustryPaymentSummaries(industryId, currentUser));
    }

    @GetMapping("/request/{purchaseRequestId}")
    public ResponseEntity<PaymentSummaryResponse> getPaymentSummaryForRequest(
            @PathVariable Long purchaseRequestId) {
        User currentUser = currentUserService.getCurrentUser();
        return ResponseEntity.ok(
                paymentService.getPaymentSummaryForRequest(purchaseRequestId, currentUser));
    }

    @PostMapping("/orders")
    public ResponseEntity<CreatePaymentOrderResponse> createRazorpayOrder(
            @RequestBody CreatePaymentOrderRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        Long purchaseRequestId = request != null ? request.getPurchaseRequestId() : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(paymentService.createRazorpayOrder(purchaseRequestId, currentUser));
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verifyRazorpayPayment(
            @RequestBody VerifyPaymentRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        VerificationOutcome outcome = paymentService.verifyRazorpayPayment(request, currentUser);

        if (!outcome.verified()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", outcome.errorMessage(),
                    "summary", outcome.summary()));
        }

        return ResponseEntity.ok(outcome.summary());
    }

    @PostMapping("/demo/complete")
    public ResponseEntity<PaymentSummaryResponse> completeDemoPayment(
            @RequestBody DemoPaymentCompleteRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        return ResponseEntity.ok(
                paymentService.completeDemoPayment(request, currentUser));
    }

    @PostMapping("/failure")
    public ResponseEntity<PaymentSummaryResponse> recordPaymentFailureOrCancellation(
            @RequestBody PaymentFailureRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        return ResponseEntity.ok(
                paymentService.recordPaymentFailureOrCancellation(request, currentUser));
    }

    @GetMapping("/payouts/farmer/{farmerId}")
    public ResponseEntity<List<PayoutAllocationResponse>> getFarmerPayouts(
            @PathVariable Long farmerId) {
        User currentUser = currentUserService.getCurrentUser();
        return ResponseEntity.ok(
                paymentService.getFarmerPayouts(farmerId, currentUser));
    }

    @GetMapping("/payouts/collector/{collectorId}")
    public ResponseEntity<List<PayoutAllocationResponse>> getCollectorPayouts(
            @PathVariable Long collectorId) {
        User currentUser = currentUserService.getCurrentUser();
        return ResponseEntity.ok(
                paymentService.getCollectorPayouts(collectorId, currentUser));
    }

    @ExceptionHandler(PaymentException.class)
    public ResponseEntity<Map<String, String>> handlePaymentException(PaymentException ex) {
        return ResponseEntity.status(ex.getStatus())
                .body(Map.of("message", ex.getMessage()));
    }
}
