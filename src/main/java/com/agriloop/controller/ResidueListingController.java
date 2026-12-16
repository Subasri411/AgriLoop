package com.agriloop.controller;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.agriloop.dto.ResidueListingResponse;
import com.agriloop.model.ResidueListing;
import com.agriloop.model.User;
import com.agriloop.repository.ResidueListingRepository;
import com.agriloop.repository.UserRepository;
import com.agriloop.service.CurrentUserService;

@RestController
@RequestMapping("/api/residues")
public class ResidueListingController {

    private final ResidueListingRepository repository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    public ResidueListingController(
            ResidueListingRepository repository,
            UserRepository userRepository,
            CurrentUserService currentUserService) {

        this.repository = repository;
        this.userRepository = userRepository;
        this.currentUserService = currentUserService;
    }

    // Add a new residue listing
    @PostMapping
    public ResponseEntity<?> addResidue(
            @RequestBody ResidueListing residue) {

        User verifiedFarmer = CurrentUserService.resolveVerifiedFarmer(
                currentUserService, userRepository);
        if (verifiedFarmer == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Authenticated account must be a registered user with FARMER role!");
        }

        String validationError = validateNewListing(residue);
        if (validationError != null) {
            return ResponseEntity.badRequest().body(validationError);
        }

        // Always bind farmerId to the authenticated farmer's verified ID
        residue.setFarmerId(verifiedFarmer.getId());
        residue.setAvailability("Available");

        ResidueListing saved = repository.save(residue);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ResidueListingResponse.from(
                        saved,
                        resolveFarmerDisplayName(verifiedFarmer, saved.getFarmerId())));
    }

    // View all residue listings
    @GetMapping
    public List<ResidueListingResponse> getAllResidues() {
        return toListingResponses(repository.findAll());
    }

    // View available residue listings
    @GetMapping("/available")
    public List<ResidueListingResponse> getAvailableResidues() {
        return toListingResponses(repository.findByAvailabilityIgnoreCase("Available"));
    }

    // View listings belonging to the logged-in farmer
    @GetMapping("/farmer/{farmerId}")
    public ResponseEntity<?> getFarmerResidues(
            @PathVariable Long farmerId) {

        User verifiedFarmer = CurrentUserService.resolveVerifiedFarmer(
                currentUserService, userRepository);

        if (verifiedFarmer == null
                || farmerId == null
                || !verifiedFarmer.getId().equals(farmerId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only view your own listings!");
        }

        return ResponseEntity.ok(
                toListingResponses(repository.findByFarmerId(verifiedFarmer.getId())));
    }

    // Search residue by type or location
    @GetMapping("/search")
    public List<ResidueListingResponse> searchResidues(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String location) {

        if (type != null && !type.isBlank()) {
            return toListingResponses(repository.findByResidueTypeContainingIgnoreCase(type));
        }

        if (location != null && !location.isBlank()) {
            return toListingResponses(repository.findByLocationContainingIgnoreCase(location));
        }

        return toListingResponses(repository.findByAvailabilityIgnoreCase("Available"));
    }

    // View a particular listing
    @GetMapping("/{id}")
    public ResponseEntity<ResidueListingResponse> getResidueById(
            @PathVariable Long id) {

        return repository.findById(id)
                .map(listing -> toListingResponses(List.of(listing)).get(0))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Delete only the logged-in farmer's own listing
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteResidue(@PathVariable Long id) {

        User verifiedFarmer = CurrentUserService.resolveVerifiedFarmer(
                currentUserService, userRepository);

        if (verifiedFarmer == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only farmers can delete listings!");
        }

        if (id == null) {
            return ResponseEntity.badRequest().body("Listing ID is required!");
        }

        ResidueListing residue = repository.findById(id).orElse(null);

        if (residue == null) {
            return ResponseEntity.notFound().build();
        }

        if (!verifiedFarmer.getId().equals(residue.getFarmerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You cannot delete another farmer's listing!");
        }

        repository.delete(residue);

        return ResponseEntity.ok("Residue listing deleted successfully!");
    }

    private String validateNewListing(ResidueListing residue) {
        if (residue == null) {
            return "Listing payload is required!";
        }
        if (residue.getResidueType() == null || residue.getResidueType().isBlank()) {
            return "Residue type is required!";
        }
        if (residue.getUnit() == null || residue.getUnit().isBlank()) {
            return "Unit is required!";
        }
        if (residue.getLocation() == null || residue.getLocation().isBlank()) {
            return "Pickup location is required!";
        }
        if (!Double.isFinite(residue.getQuantity()) || residue.getQuantity() <= 0) {
            return "Quantity must be greater than zero!";
        }
        if (!Double.isFinite(residue.getPricePerUnit()) || residue.getPricePerUnit() < 0) {
            return "Price per unit cannot be negative!";
        }
        Double minOrderQty = residue.getMinOrderQuantity();
        if (minOrderQty != null) {
            if (!Double.isFinite(minOrderQty) || minOrderQty <= 0) {
                return "Minimum order quantity must be greater than zero!";
            }
            if (minOrderQty > residue.getQuantity()) {
                return "Minimum order quantity cannot exceed available listing quantity!";
            }
        }
        return null;
    }

    private List<ResidueListingResponse> toListingResponses(List<ResidueListing> listings) {
        if (listings == null || listings.isEmpty()) {
            return List.of();
        }

        Set<Long> farmerIds = listings.stream()
                .map(ResidueListing::getFarmerId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, User> usersById = farmerIds.isEmpty()
                ? Map.of()
                : userRepository.findAllById(farmerIds).stream()
                        .collect(Collectors.toMap(
                                User::getId,
                                Function.identity(),
                                (existing, duplicate) -> existing));

        return listings.stream()
                .map(listing -> {
                    User farmer = listing.getFarmerId() != null
                            ? usersById.get(listing.getFarmerId())
                            : null;
                    String farmerName = resolveFarmerDisplayName(farmer, listing.getFarmerId());
                    return ResidueListingResponse.from(listing, farmerName);
                })
                .toList();
    }

    private static String resolveFarmerDisplayName(User farmer, Long farmerId) {
        if (farmer != null
                && "FARMER".equalsIgnoreCase(farmer.getRole())
                && farmer.getName() != null
                && !farmer.getName().isBlank()) {
            return farmer.getName().trim();
        }
        return farmerId != null ? "Farmer #" + farmerId : "Unknown Farmer";
    }
}
