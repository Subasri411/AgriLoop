package com.agriloop.dto;

import com.agriloop.model.ResidueListing;

/**
 * Safe read-only marketplace projection of a residue listing with resolved farmer attribution
 * and runtime effective minimum order quantity. Never exposes sensitive user account fields.
 */
public record ResidueListingResponse(
        Long id,
        Long farmerId,
        String farmerName,
        String residueType,
        double quantity,
        Double minOrderQuantity,
        double effectiveMinOrderQuantity,
        String unit,
        double pricePerUnit,
        String location,
        String availability,
        String description) {

    public static ResidueListingResponse from(ResidueListing listing, String farmerName) {
        return new ResidueListingResponse(
                listing.getId(),
                listing.getFarmerId(),
                farmerName,
                listing.getResidueType(),
                listing.getQuantity(),
                listing.getMinOrderQuantity(),
                listing.resolveEffectiveMinOrderQuantity(),
                listing.getUnit(),
                listing.getPricePerUnit(),
                listing.getLocation(),
                listing.getAvailability(),
                listing.getDescription());
    }
}
