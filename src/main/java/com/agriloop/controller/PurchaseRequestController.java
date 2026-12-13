
package com.agriloop.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import com.agriloop.model.PurchaseRequest;
import com.agriloop.model.ResidueListing;
import com.agriloop.model.TransportJob;
import com.agriloop.model.User;
import com.agriloop.repository.PurchaseRequestRepository;
import com.agriloop.repository.ResidueListingRepository;
import com.agriloop.repository.TransportJobRepository;
import com.agriloop.service.CurrentUserService;

@RestController
@RequestMapping("/api/requests")
public class PurchaseRequestController {

    private final PurchaseRequestRepository repository;
    private final TransportJobRepository transportJobRepository;
    private final ResidueListingRepository residueRepository;
    private final CurrentUserService currentUserService;

    public PurchaseRequestController(
            PurchaseRequestRepository repository,
            TransportJobRepository transportJobRepository,
            ResidueListingRepository residueRepository,
            CurrentUserService currentUserService) {

        this.repository = repository;
        this.transportJobRepository = transportJobRepository;
        this.residueRepository = residueRepository;
        this.currentUserService = currentUserService;
    }

    // Create a purchase request - INDUSTRY only
    @PostMapping
    public ResponseEntity<?> createRequest(
            @RequestBody PurchaseRequest request) {

        User user = currentUserService.getCurrentUser();

        if (!"INDUSTRY".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only industries can create purchase requests!");
        }

        if (request.getRequestedQuantity() <= 0) {
            return ResponseEntity.badRequest()
                    .body("Requested quantity must be greater than zero!");
        }

        ResidueListing residue = residueRepository
                .findById(request.getResidueId()).orElse(null);

        if (residue == null) {
            return ResponseEntity.notFound().build();
        }

        if (!"Available".equalsIgnoreCase(residue.getAvailability())) {
            return ResponseEntity.badRequest()
                    .body("This residue listing is not available!");
        }

        if (request.getRequestedQuantity() > residue.getQuantity()) {
            return ResponseEntity.badRequest()
                    .body("Requested quantity exceeds available stock!");
        }

        // Get industry ID from authenticated user
        request.setIndustryId(user.getId());
        request.setFarmerId(residue.getFarmerId());
        request.setStatus("PENDING");

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(repository.save(request));
    }

    // View requests received by the logged-in farmer
    @GetMapping("/farmer/{farmerId}")
    public ResponseEntity<?> getFarmerRequests(
            @PathVariable Long farmerId) {

        User user = currentUserService.getCurrentUser();

        if (!"FARMER".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(farmerId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only view your own requests!");
        }

        return ResponseEntity.ok(
                repository.findByFarmerId(user.getId()));
    }

    // View requests sent by the logged-in industry
    @GetMapping("/industry/{industryId}")
    public ResponseEntity<?> getIndustryRequests(
            @PathVariable Long industryId) {

        User user = currentUserService.getCurrentUser();

        if (!"INDUSTRY".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(industryId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only view your own requests!");
        }

        return ResponseEntity.ok(
                repository.findByIndustryId(user.getId()));
    }

    // Accept a purchase request - listing owner only
    @PutMapping("/{id}/accept")
    @Transactional
    public ResponseEntity<?> acceptRequest(@PathVariable Long id) {

        User user = currentUserService.getCurrentUser();

        if (!"FARMER".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only farmers can accept requests!");
        }

        PurchaseRequest request = repository.findById(id).orElse(null);

        if (request == null) {
            return ResponseEntity.notFound().build();
        }

        if (!user.getId().equals(request.getFarmerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You cannot accept another farmer's request!");
        }

        if (!"PENDING".equals(request.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("This request has already been processed!");
        }

        ResidueListing residue = residueRepository
                .findById(request.getResidueId()).orElse(null);

        if (residue == null) {
            return ResponseEntity.badRequest()
                    .body("Residue listing not found!");
        }

        if (request.getRequestedQuantity() > residue.getQuantity()) {
            return ResponseEntity.badRequest()
                    .body("Not enough residue stock available!");
        }

        double remainingQuantity = residue.getQuantity()
                - request.getRequestedQuantity();

        residue.setQuantity(remainingQuantity);

        if (remainingQuantity == 0) {
            residue.setAvailability("Unavailable");
        }

        residueRepository.save(residue);

        request.setStatus("ACCEPTED");
        PurchaseRequest savedRequest = repository.save(request);

        TransportJob job = new TransportJob();
        job.setPurchaseRequestId(savedRequest.getId());
        transportJobRepository.save(job);

        return ResponseEntity.ok(savedRequest);
    }

    // Reject a purchase request - listing owner only
    @PutMapping("/{id}/reject")
    public ResponseEntity<?> rejectRequest(@PathVariable Long id) {

        User user = currentUserService.getCurrentUser();

        if (!"FARMER".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only farmers can reject requests!");
        }

        PurchaseRequest request = repository.findById(id).orElse(null);

        if (request == null) {
            return ResponseEntity.notFound().build();
        }

        if (!user.getId().equals(request.getFarmerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You cannot reject another farmer's request!");
        }

        if (!"PENDING".equals(request.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("This request has already been processed!");
        }

        request.setStatus("REJECTED");
        return ResponseEntity.ok(repository.save(request));
    }
}
