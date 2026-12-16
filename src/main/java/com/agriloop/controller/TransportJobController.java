package com.agriloop.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.agriloop.model.TransportJob;
import com.agriloop.model.PurchaseRequest;
import com.agriloop.model.User;
import com.agriloop.repository.TransportJobRepository;
import com.agriloop.repository.PurchaseRequestRepository;
import com.agriloop.service.CurrentUserService;

@RestController
@RequestMapping("/api/transport")
public class TransportJobController {

    private final TransportJobRepository repository;
    private final PurchaseRequestRepository purchaseRequestRepository;
    private final CurrentUserService currentUserService;

    public TransportJobController(
            TransportJobRepository repository,
            PurchaseRequestRepository purchaseRequestRepository,
            CurrentUserService currentUserService) {

        this.repository = repository;
        this.purchaseRequestRepository = purchaseRequestRepository;
        this.currentUserService = currentUserService;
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
            @PathVariable Long collectorId) {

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

        job.setCollectorId(user.getId());
        job.setStatus("ASSIGNED");

        return ResponseEntity.ok(repository.save(job));
    }

    // Confirm pickup - assigned collector only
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

        job.setPickupStatus("PICKED_UP");
        job.setStatus("IN_TRANSIT");

        return ResponseEntity.ok(repository.save(job));
    }

    // Confirm delivery - assigned collector only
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

        job.setDeliveryStatus("DELIVERED");
        job.setStatus("DELIVERED_PENDING_CONFIRMATION");

        return ResponseEntity.ok(repository.save(job));
    }

    // Confirm receipt - original industry only
    @PutMapping("/{id}/confirm-delivery/{industryId}")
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

        if (!"DELIVERED_PENDING_CONFIRMATION".equalsIgnoreCase(job.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("Delivery is not ready for confirmation!");
        }

        job.setIndustryConfirmation("CONFIRMED");
        job.setStatus("COMPLETED");

        return ResponseEntity.ok(repository.save(job));
    }
}
