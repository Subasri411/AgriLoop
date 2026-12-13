
package com.agriloop.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.agriloop.model.ResidueListing;
import com.agriloop.repository.ResidueListingRepository;
import com.agriloop.service.CurrentUserService;
import com.agriloop.model.User;

@RestController
@RequestMapping("/api/residues")
public class ResidueListingController {

    private final ResidueListingRepository repository;
    private final CurrentUserService currentUserService;

    public ResidueListingController(
            ResidueListingRepository repository,
            CurrentUserService currentUserService) {

        this.repository = repository;
        this.currentUserService = currentUserService;
    }

    // Add a new residue listing
    @PostMapping
    public ResponseEntity<?> addResidue(
            @RequestBody ResidueListing residue) {

        User user = currentUserService.getCurrentUser();

        if (!"FARMER".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only farmers can add residue listings!");
        }

        // Always use the authenticated farmer's ID
        residue.setFarmerId(user.getId());
        residue.setAvailability("Available");

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(repository.save(residue));
    }

    // View all residue listings
    @GetMapping
    public List<ResidueListing> getAllResidues() {
        return repository.findAll();
    }

    // View available residue listings
    @GetMapping("/available")
    public List<ResidueListing> getAvailableResidues() {
        return repository.findByAvailabilityIgnoreCase("Available");
    }

    // View listings belonging to the logged-in farmer
    @GetMapping("/farmer/{farmerId}")
    public ResponseEntity<?> getFarmerResidues(
            @PathVariable Long farmerId) {

        User user = currentUserService.getCurrentUser();

        if (!"FARMER".equalsIgnoreCase(user.getRole())
                || !user.getId().equals(farmerId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You can only view your own listings!");
        }

        return ResponseEntity.ok(
                repository.findByFarmerId(user.getId()));
    }

    // Search residue by type or location
    @GetMapping("/search")
    public List<ResidueListing> searchResidues(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String location) {

        if (type != null && !type.isBlank()) {
            return repository.findByResidueTypeContainingIgnoreCase(type);
        }

        if (location != null && !location.isBlank()) {
            return repository.findByLocationContainingIgnoreCase(location);
        }

        return repository.findByAvailabilityIgnoreCase("Available");
    }

    // View a particular listing
    @GetMapping("/{id}")
    public ResponseEntity<ResidueListing> getResidueById(
            @PathVariable Long id) {

        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Delete only the logged-in farmer's own listing
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteResidue(@PathVariable Long id) {

        User user = currentUserService.getCurrentUser();

        if (!"FARMER".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Only farmers can delete listings!");
        }

        ResidueListing residue = repository.findById(id).orElse(null);

        if (residue == null) {
            return ResponseEntity.notFound().build();
        }

        if (!user.getId().equals(residue.getFarmerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("You cannot delete another farmer's listing!");
        }

        repository.delete(residue);

        return ResponseEntity.ok("Residue listing deleted successfully!");
    }
}
