package com.agriloop.controller;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import com.agriloop.dto.AcceptTransportJobRequest;
import com.agriloop.model.ResidueListing;
import com.agriloop.model.TransportJob;
import com.agriloop.model.PurchaseRequest;
import com.agriloop.model.User;
import com.agriloop.repository.ResidueListingRepository;
import com.agriloop.repository.TransportJobRepository;
import com.agriloop.repository.PurchaseRequestRepository;
import com.agriloop.service.CurrentUserService;
import com.agriloop.service.PaymentService;

@RestController
@RequestMapping("/api/transport")
public class TransportJobController {

    private final TransportJobRepository repository;
    private final PurchaseRequestRepository purchaseRequestRepository;
    private final ResidueListingRepository residueListingRepository;
    private final CurrentUserService currentUserService;
    private final PaymentService paymentService;

    public TransportJobController(
            TransportJobRepository repository,
            PurchaseRequestRepository purchaseRequestRepository,
            ResidueListingRepository residueListingRepository,
            CurrentUserService currentUserService,
            PaymentService paymentService) {

        this.repository = repository;
        this.purchaseRequestRepository = purchaseRequestRepository;
        this.residueListingRepository = residueListingRepository;
        this.currentUserService = currentUserService;
        this.paymentService = paymentService;
    }

    // View available transport jobs - COLLECTOR only
    @GetMapping("/available")
    public ResponseEntity<?> getAvailableJobs() {

        User user = currentUserService.getCurrentUser();

        if (!"COLLECTOR".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only collectors can view available transport jobs!");
        }

        return ResponseEntity.ok(repository.findByStatus("AVAILABLE"));
    }

    // View jobs assigned to the logged-in collector
    @GetMapping("/collector/{collectorId}")
    public ResponseEntity<?> getCollectorJobs(
            @PathVariable Long collectorId) {

        User user = currentUserService.getCurrentUser();

        if (!"COLLECTOR".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(collectorId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only view your own transport jobs!");
        }

        return ResponseEntity.ok(repository.findByCollectorId(user.getId()));
    }

    // View transport jobs for the logged-in industry's purchase requests
    @GetMapping("/industry/{industryId}")
    public ResponseEntity<?> getIndustryJobs(
            @PathVariable Long industryId) {

        User user = currentUserService.getCurrentUser();

        if (!"INDUSTRY".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(industryId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only view your own transport jobs!");
        }

        List<PurchaseRequest> requests =
                purchaseRequestRepository.findByIndustryId(user.getId());

        if (requests.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }

        List<Long> requestIds = requests.stream()
                .map(PurchaseRequest::getId)
                .toList();

        return ResponseEntity.ok(
                repository.findByPurchaseRequestIdIn(requestIds));
    }

    // View a transport job
    @GetMapping("/{id}")
    public ResponseEntity<?> getJobById(@PathVariable Long id) {

        User user = currentUserService.getCurrentUser();

        TransportJob job = repository.findById(id).orElse(null);

        if (job == null) {
            return ResponseEntity.notFound().build();
        }

        if ("COLLECTOR".equalsIgnoreCase(user.getRole())
                && user.getId().equals(job.getCollectorId())) {
            return ResponseEntity.ok(job);
        }

        if ("INDUSTRY".equalsIgnoreCase(user.getRole())) {

            PurchaseRequest request = purchaseRequestRepository
                    .findById(job.getPurchaseRequestId()).orElse(null);

            if (request != null
                    && user.getId().equals(request.getIndustryId())) {
                return ResponseEntity.ok(job);
            }
        }

        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body("You are not authorized to view this transport job!");
    }

    // Accept an available job - COLLECTOR only
    @PutMapping("/{id}/accept/{collectorId}")
    public ResponseEntity<?> acceptJob(
            @PathVariable Long id,
            @PathVariable Long collectorId,
            @RequestBody(required = false) AcceptTransportJobRequest body) {

        User user = currentUserService.getCurrentUser();

        if (!"COLLECTOR".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(collectorId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only the logged-in collector can accept jobs!");
        }

        TransportJob job = repository.findById(id).orElse(null);

        if (job == null) {
            return ResponseEntity.notFound().build();
        }

        if (!"AVAILABLE".equalsIgnoreCase(job.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("This job is no longer available!");
        }

        BigDecimal fee = paymentService.getDefaultTransportFeeInr();
        if (body != null && body.getTransportationFee() != null) {
            if (body.getTransportationFee().compareTo(BigDecimal.ZERO) <= 0) {
                return ResponseEntity.badRequest()
                        .body("Transportation fee must be greater than zero!");
            }
            fee = body.getTransportationFee().setScale(2, RoundingMode.HALF_UP);
        }

        job.setCollectorId(user.getId());
        job.setTransportationFee(fee);
        job.setPaymentStatus("PENDING");
        job.setStatus("ASSIGNED");
        job.setAcceptedAt(LocalDateTime.now());

        return ResponseEntity.ok(repository.save(job));
    }

    // Confirm pickup - assigned collector only (requires verified buyer payment)
    @PutMapping("/{id}/pickup/{collectorId}")
    public ResponseEntity<?> confirmPickup(
            @PathVariable Long id,
            @PathVariable Long collectorId) {

        User user = currentUserService.getCurrentUser();

        if (!"COLLECTOR".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(collectorId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only the assigned collector can confirm pickup!");
        }

        TransportJob job = repository.findById(id).orElse(null);

        if (job == null) {
            return ResponseEntity.notFound().build();
        }

        if (!user.getId().equals(job.getCollectorId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("This job is assigned to another collector!");
        }

        if (!"ASSIGNED".equalsIgnoreCase(job.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("This job is not ready for pickup!");
        }

        if (!paymentService.isPurchaseRequestPaid(job.getPurchaseRequestId())
                || !"PAID".equalsIgnoreCase(job.getPaymentStatus())) {
            return ResponseEntity.badRequest()
                    .body("Buyer payment must be verified before pickup can proceed!");
        }

        job.setPickupStatus("PICKED_UP");
        job.setStatus("IN_TRANSIT");
        job.setPickedUpAt(LocalDateTime.now());

        return ResponseEntity.ok(repository.save(job));
    }

    // Confirm delivery - assigned collector only (requires verified buyer payment)
    @PutMapping("/{id}/deliver/{collectorId}")
    public ResponseEntity<?> confirmDelivery(
            @PathVariable Long id,
            @PathVariable Long collectorId) {

        User user = currentUserService.getCurrentUser();

        if (!"COLLECTOR".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(collectorId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only the assigned collector can confirm delivery!");
        }

        TransportJob job = repository.findById(id).orElse(null);

        if (job == null) {
            return ResponseEntity.notFound().build();
        }

        if (!user.getId().equals(job.getCollectorId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("This job is assigned to another collector!");
        }

        if (!"IN_TRANSIT".equalsIgnoreCase(job.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("This job is not currently in transit!");
        }

        if (!paymentService.isPurchaseRequestPaid(job.getPurchaseRequestId())) {
            return ResponseEntity.badRequest()
                    .body("Buyer payment must be verified before delivery can proceed!");
        }

        job.setDeliveryStatus("DELIVERED");
        job.setStatus("DELIVERED_PENDING_CONFIRMATION");
        job.setDeliveredAt(LocalDateTime.now());

        return ResponseEntity.ok(repository.save(job));
    }

    // Confirm receipt - original industry only (marks farmer & collector payouts ELIGIBLE)
    @PutMapping("/{id}/confirm-delivery/{industryId}")
    @Transactional
    public ResponseEntity<?> confirmIndustryDelivery(
            @PathVariable Long id,
            @PathVariable Long industryId) {

        User user = currentUserService.getCurrentUser();

        if (!"INDUSTRY".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(industryId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only the logged-in industry can confirm receipt!");
        }

        TransportJob job = repository.findById(id).orElse(null);

        if (job == null) {
            return ResponseEntity.notFound().build();
        }

        PurchaseRequest request = purchaseRequestRepository
                .findById(job.getPurchaseRequestId()).orElse(null);

        if (request == null) {
            return ResponseEntity.badRequest()
                    .body("Purchase request not found!");
        }

        if (!user.getId().equals(request.getIndustryId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You cannot confirm another industry's delivery!");
        }

        if ("COMPLETED".equalsIgnoreCase(job.getStatus())
                || "CONFIRMED".equalsIgnoreCase(job.getIndustryConfirmation())
                || Boolean.TRUE.equals(job.getQuantityDeducted())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body("Delivery has already been confirmed!");
        }

        if (!"DELIVERED_PENDING_CONFIRMATION".equalsIgnoreCase(job.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("Delivery is not ready for confirmation!");
        }

        if (!paymentService.isPurchaseRequestPaid(job.getPurchaseRequestId())) {
            return ResponseEntity.badRequest()
                    .body("Payment must be verified before delivery confirmation!");
        }

        ResidueListing residue = residueListingRepository
                .findById(request.getResidueId()).orElse(null);

        if (residue == null) {
            return ResponseEntity.badRequest()
                    .body("Associated residue listing not found!");
        }

        if (request.getRequestedQuantity() <= 0) {
            return ResponseEntity.badRequest()
                    .body("Invalid purchase request quantity!");
        }

        double rawRemaining = residue.getQuantity() - request.getRequestedQuantity();
        if (rawRemaining < -1e-6) {
            return ResponseEntity.badRequest()
                    .body("Insufficient remaining stock on residue listing to confirm delivery!");
        }

        double remainingQuantity = Math.round(rawRemaining * 10000.0) / 10000.0;
        if (remainingQuantity <= 1e-6) {
            remainingQuantity = 0.0;
            residue.setAvailability("Unavailable");
        } else {
            residue.setAvailability("Available");
        }
        residue.setQuantity(remainingQuantity);
        residueListingRepository.save(residue);

        job.setIndustryConfirmation("CONFIRMED");
        job.setStatus("COMPLETED");
        job.setConfirmedAt(LocalDateTime.now());
        job.setQuantityDeducted(true);
        TransportJob savedJob = repository.save(job);

        paymentService.markPayoutsEligibleForPurchaseRequest(job.getPurchaseRequestId());

        return ResponseEntity.ok(savedJob);
    }
}
