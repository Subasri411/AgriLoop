package com.agriloop.model;

import jakarta.persistence.*;

@Entity
@Table(name = "residue_listings")
public class ResidueListing {

    public static final double DEFAULT_MIN_ORDER_QUANTITY = 0.01;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long farmerId;

    private String residueType;

    private double quantity;

    @Column(name = "min_order_quantity")
    private Double minOrderQuantity;

    private String unit;

    private double pricePerUnit;

    private String location;

    private String availability;

    private String description;

    public Long getId() {
        return id;
    }

    public Long getFarmerId() {
        return farmerId;
    }

    public void setFarmerId(Long farmerId) {
        this.farmerId = farmerId;
    }

    public String getResidueType() {
        return residueType;
    }

    public void setResidueType(String residueType) {
        this.residueType = residueType;
    }

    public double getQuantity() {
        return quantity;
    }

    public void setQuantity(double quantity) {
        if (quantity < 0) {
            throw new IllegalArgumentException(
                    "Quantity cannot be negative!");
        }

        this.quantity = quantity;
    }

    public Double getMinOrderQuantity() {
        return minOrderQuantity;
    }

    public void setMinOrderQuantity(Double minOrderQuantity) {
        if (minOrderQuantity != null && minOrderQuantity < 0) {
            throw new IllegalArgumentException(
                    "Minimum order quantity cannot be negative!");
        }
        this.minOrderQuantity = minOrderQuantity;
    }

    /**
     * Resolves the effective minimum order quantity in the listing's own unit.
     * Falls back to 0.01 for legacy listings with null minimum, and caps at remaining stock
     * after partial deliveries so a final order can purchase the remaining balance.
     */
    public double resolveEffectiveMinOrderQuantity() {
        if (quantity <= 0) {
            return 0.0;
        }
        double configuredMin = (minOrderQuantity != null && minOrderQuantity > 0)
                ? minOrderQuantity
                : DEFAULT_MIN_ORDER_QUANTITY;
        return Math.min(configuredMin, quantity);
    }

    public String getUnit() {
        return unit;
    }

    public void setUnit(String unit) {
        this.unit = unit;
    }

    public double getPricePerUnit() {
        return pricePerUnit;
    }

    public void setPricePerUnit(double pricePerUnit) {
        this.pricePerUnit = pricePerUnit;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public String getAvailability() {
        return availability;
    }

    public void setAvailability(String availability) {
        this.availability = availability;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }
}