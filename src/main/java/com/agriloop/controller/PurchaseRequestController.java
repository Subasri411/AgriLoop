
package com.agriloop.controller;

import java.math.BigDecimal;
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
import com.agriloop.repository.UserRepository;
import com.agriloop.service.CurrentUserService;

@RestController
@RequestMapping("/api/requests")
public class PurchaseRequestController {

    private static final double QUANTITY_EPSILON = 1e-6;

    private final PurchaseRequestRepository repository;
    private final TransportJobRepository transportJobRepository;
    private final ResidueListingRepository residueRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    public PurchaseRequestController(
            PurchaseRequestRepository repository,
            TransportJobRepository transportJobRepository,
            ResidueListingRepository residueRepository,
            UserRepository userRepository,
            CurrentUserService currentUserService) {

        this.repository = repository;
        this.transportJobRepository = transportJobRepository;
        this.residueRepository = residueRepository;
        this.userRepository = userRepository;
        this.currentUserService = currentUserService;
    }

    // Create a purchase request - INDUSTRY only
    @PostMapping
    public ResponseEntity<?> createRequest(
            @RequestBody PurchaseRequest request) {

        User user = currentUserService.getCurrentUser();

        if (user == null || user.getId() == null || !"INDUSTRY".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only industries can create purchase requests!");
        }

        if (request == null || request.getResidueId() == null) {
            return ResponseEntity.badRequest()
                    .body("Residue listing ID is required!");
        }

        if (!Double.isFinite(request.getRequestedQuantity())
                || request.getRequestedQuantity() <= 0) {
            return ResponseEntity.badRequest()
                    .body("Requested quantity must be greater than zero!");
        }

        ResidueListing residue = residueRepository
                .findById(request.getResidueId()).orElse(null);

        if (residue == null) {
            return ResponseEntity.notFound().build();
        }

        if (!"Available".equalsIgnoreCase(residue.getAvailability())
                || residue.getQuantity() <= 0) {
            return ResponseEntity.badRequest()
                    .body("This residue listing is not available!");
        }

        User listingOwner = CurrentUserService.findVerifiedFarmerById(
                residue.getFarmerId(), userRepository);
        if (listingOwner == null) {
            return ResponseEntity.badRequest()
                    .body("Residue listing owner is not a valid FARMER account!");
        }

        String qtyError = validateQuantityBounds(
                request.getRequestedQuantity(), residue, false);
        if (qtyError != null) {
            return ResponseEntity.badRequest().body(qtyError);
        }

        // Get industry ID from authenticated user and owner from verified listing
        request.setIndustryId(user.getId());
        request.setFarmerId(listingOwner.getId());
        request.setStatus("PENDING");

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(repository.save(request));
    }

    // View requests received by the logged-in farmer
    @GetMapping("/farmer/{farmerId}")
    public ResponseEntity<?> getFarmerRequests(
            @PathVariable Long farmerId) {

        User verifiedFarmer = CurrentUserService.resolveVerifiedFarmer(
                currentUserService, userRepository);

        if (verifiedFarmer == null
                || farmerId == null
                || !verifiedFarmer.getId().equals(farmerId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only view your own requests!");
        }

        return ResponseEntity.ok(
                repository.findByFarmerId(verifiedFarmer.getId()));
    }

    // View requests sent by the logged-in industry
    @GetMapping("/industry/{industryId}")
    public ResponseEntity<?> getIndustryRequests(
            @PathVariable Long industryId) {

        User user = currentUserService.getCurrentUser();

        if (user == null || user.getId() == null
                || industryId == null
                || !"INDUSTRY".equalsIgnoreCase(user.getRole())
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

        User verifiedFarmer = CurrentUserService.resolveVerifiedFarmer(
                currentUserService, userRepository);

        if (verifiedFarmer == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only farmers can accept requests!");
        }

        if (id == null) {
            return ResponseEntity.badRequest().body("Request ID is required!");
        }

        PurchaseRequest request = repository.findById(id).orElse(null);

        if (request == null) {
            return ResponseEntity.notFound().build();
        }

        if (!verifiedFarmer.getId().equals(request.getFarmerId())) {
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

        if (!verifiedFarmer.getId().equals(residue.getFarmerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only accept requests for your own residue listings!");
        }

        if (!"Available".equalsIgnoreCase(residue.getAvailability())
                || residue.getQuantity() <= 0) {
            return ResponseEntity.badRequest()
                    .body("This residue listing is not available!");
        }

        String qtyError = validateQuantityBounds(
                request.getRequestedQuantity(), residue, true);
        if (qtyError != null) {
            return ResponseEntity.badRequest().body(qtyError);
        }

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

        User verifiedFarmer = CurrentUserService.resolveVerifiedFarmer(
                currentUserService, userRepository);

        if (verifiedFarmer == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only farmers can reject requests!");
        }

        if (id == null) {
            return ResponseEntity.badRequest().body("Request ID is required!");
        }

        PurchaseRequest request = repository.findById(id).orElse(null);

        if (request == null) {
            return ResponseEntity.notFound().build();
        }

        if (!verifiedFarmer.getId().equals(request.getFarmerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You cannot reject another farmer's request!");
        }

        if (request.getResidueId() != null) {
            ResidueListing residue = residueRepository.findById(request.getResidueId()).orElse(null);
            if (residue != null && !verifiedFarmer.getId().equals(residue.getFarmerId())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body("You can only reject requests for your own residue listings!");
            }
        }

        if (!"PENDING".equals(request.getStatus())) {
            return ResponseEntity.badRequest()
                    .body("This request has already been processed!");
        }

        request.setStatus("REJECTED");
        return ResponseEntity.ok(repository.save(request));
    }

    private String validateQuantityBounds(
            double requestedQuantity,
            ResidueListing residue,
            boolean isAccept) {

        if (!Double.isFinite(requestedQuantity) || requestedQuantity <= 0) {
            return "Requested quantity must be greater than zero!";
        }

        double available = residue.getQuantity();
        double effectiveMin = residue.resolveEffectiveMinOrderQuantity();
        String unit = (residue.getUnit() != null && !residue.getUnit().isBlank())
                ? residue.getUnit().trim()
                : "units";

        if (requestedQuantity + QUANTITY_EPSILON < effectiveMin) {
            return String.format(
                    "Requested quantity must be at least %s %s!",
                    formatQuantity(effectiveMin),
                    unit);
        }

        if (requestedQuantity > available + QUANTITY_EPSILON) {
            return isAccept
                    ? "Not enough residue stock available!"
                    : "Requested quantity exceeds available stock!";
        }

        return null;
    }

    private static String formatQuantity(double value) {
        return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();
    }
}
