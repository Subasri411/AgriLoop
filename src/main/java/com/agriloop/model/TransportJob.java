package com.agriloop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "transport_jobs")
public class TransportJob {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long purchaseRequestId;

    private Long collectorId;

    private String status = "AVAILABLE";

    private String pickupStatus = "PENDING";

    private String deliveryStatus = "PENDING";

    private String industryConfirmation = "PENDING";

    private Boolean quantityDeducted = false;

    @Column(precision = 12, scale = 2)
    private BigDecimal transportationFee;

    @Column(length = 30)
    private String paymentStatus = "PENDING";

    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime acceptedAt;

    private LocalDateTime pickedUpAt;

    private LocalDateTime deliveredAt;

    private LocalDateTime confirmedAt;

    public Long getId() {
        return id;
    }

    public Long getPurchaseRequestId() {
        return purchaseRequestId;
    }

    public void setPurchaseRequestId(Long purchaseRequestId) {
        this.purchaseRequestId = purchaseRequestId;
    }

    public Long getCollectorId() {
        return collectorId;
    }

    public void setCollectorId(Long collectorId) {
        this.collectorId = collectorId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getPickupStatus() {
        return pickupStatus;
    }

    public void setPickupStatus(String pickupStatus) {
        this.pickupStatus = pickupStatus;
    }

    public String getDeliveryStatus() {
        return deliveryStatus;
    }

    public void setDeliveryStatus(String deliveryStatus) {
        this.deliveryStatus = deliveryStatus;
    }

    public String getIndustryConfirmation() {
        return industryConfirmation;
    }

    public void setIndustryConfirmation(String industryConfirmation) {
        this.industryConfirmation = industryConfirmation;
    }

    public Boolean getQuantityDeducted() {
        return quantityDeducted;
    }

    public void setQuantityDeducted(Boolean quantityDeducted) {
        this.quantityDeducted = quantityDeducted;
    }

    public BigDecimal getTransportationFee() {
        return transportationFee;
    }

    public void setTransportationFee(BigDecimal transportationFee) {
        this.transportationFee = transportationFee;
    }

    public String getPaymentStatus() {
        return paymentStatus;
    }

    public void setPaymentStatus(String paymentStatus) {
        this.paymentStatus = paymentStatus;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getAcceptedAt() {
        return acceptedAt;
    }

    public void setAcceptedAt(LocalDateTime acceptedAt) {
        this.acceptedAt = acceptedAt;
    }

    public LocalDateTime getPickedUpAt() {
        return pickedUpAt;
    }

    public void setPickedUpAt(LocalDateTime pickedUpAt) {
        this.pickedUpAt = pickedUpAt;
    }

    public LocalDateTime getDeliveredAt() {
        return deliveredAt;
    }

    public void setDeliveredAt(LocalDateTime deliveredAt) {
        this.deliveredAt = deliveredAt;
    }

    public LocalDateTime getConfirmedAt() {
        return confirmedAt;
    }

    public void setConfirmedAt(LocalDateTime confirmedAt) {
        this.confirmedAt = confirmedAt;
    }
}