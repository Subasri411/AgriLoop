package com.agriloop.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "payment_transactions",
    indexes = {
        @Index(name = "idx_payment_purchase_request", columnList = "purchaseRequestId"),
        @Index(name = "idx_payment_industry", columnList = "industryId")
    }
)
public class PaymentTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long purchaseRequestId;

    @Column(nullable = false)
    private Long transportJobId;

    @Column(nullable = false)
    private Long industryId;

    @Column(nullable = false)
    private Long farmerId;

    @Column(nullable = false)
    private Long collectorId;

    @Column(nullable = false)
    private Long residueAmountPaise;

    @Column(nullable = false)
    private Long transportFeePaise;

    @Column(nullable = false)
    private Long serviceFeePaise;

    @Column(nullable = false)
    private Long totalAmountPaise;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal residueAmountInr;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal transportFeeInr;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal serviceFeeInr;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmountInr;

    @Column(nullable = false, length = 10)
    private String currency = "INR";

    @Column(length = 20)
    private String paymentProvider = "DEMO";

    @Column(unique = true, nullable = false, length = 100)
    private String razorpayOrderId;

    @Column(unique = true, length = 100)
    private String razorpayPaymentId;

    @Column(length = 256)
    private String razorpaySignature;

    @Column(length = 80)
    private String receipt;

    @Column(nullable = false, length = 30)
    private String status = "CREATED";

    @Column(length = 100)
    private String failureCode;

    @Column(length = 500)
    private String failureReason;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    private LocalDateTime paidAt;

    public Long getId() {
        return id;
    }

    public Long getPurchaseRequestId() {
        return purchaseRequestId;
    }

    public void setPurchaseRequestId(Long purchaseRequestId) {
        this.purchaseRequestId = purchaseRequestId;
    }

    public Long getTransportJobId() {
        return transportJobId;
    }

    public void setTransportJobId(Long transportJobId) {
        this.transportJobId = transportJobId;
    }

    public Long getIndustryId() {
        return industryId;
    }

    public void setIndustryId(Long industryId) {
        this.industryId = industryId;
    }

    public Long getFarmerId() {
        return farmerId;
    }

    public void setFarmerId(Long farmerId) {
        this.farmerId = farmerId;
    }

    public Long getCollectorId() {
        return collectorId;
    }

    public void setCollectorId(Long collectorId) {
        this.collectorId = collectorId;
    }

    public Long getResidueAmountPaise() {
        return residueAmountPaise;
    }

    public void setResidueAmountPaise(Long residueAmountPaise) {
        this.residueAmountPaise = residueAmountPaise;
    }

    public Long getTransportFeePaise() {
        return transportFeePaise;
    }

    public void setTransportFeePaise(Long transportFeePaise) {
        this.transportFeePaise = transportFeePaise;
    }

    public Long getServiceFeePaise() {
        return serviceFeePaise;
    }

    public void setServiceFeePaise(Long serviceFeePaise) {
        this.serviceFeePaise = serviceFeePaise;
    }

    public Long getTotalAmountPaise() {
        return totalAmountPaise;
    }

    public void setTotalAmountPaise(Long totalAmountPaise) {
        this.totalAmountPaise = totalAmountPaise;
    }

    public BigDecimal getResidueAmountInr() {
        return residueAmountInr;
    }

    public void setResidueAmountInr(BigDecimal residueAmountInr) {
        this.residueAmountInr = residueAmountInr;
    }

    public BigDecimal getTransportFeeInr() {
        return transportFeeInr;
    }

    public void setTransportFeeInr(BigDecimal transportFeeInr) {
        this.transportFeeInr = transportFeeInr;
    }

    public BigDecimal getServiceFeeInr() {
        return serviceFeeInr;
    }

    public void setServiceFeeInr(BigDecimal serviceFeeInr) {
        this.serviceFeeInr = serviceFeeInr;
    }

    public BigDecimal getTotalAmountInr() {
        return totalAmountInr;
    }

    public void setTotalAmountInr(BigDecimal totalAmountInr) {
        this.totalAmountInr = totalAmountInr;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getPaymentProvider() {
        return paymentProvider;
    }

    public void setPaymentProvider(String paymentProvider) {
        this.paymentProvider = paymentProvider;
    }

    public String getRazorpayOrderId() {
        return razorpayOrderId;
    }

    public void setRazorpayOrderId(String razorpayOrderId) {
        this.razorpayOrderId = razorpayOrderId;
    }

    public String getRazorpayPaymentId() {
        return razorpayPaymentId;
    }

    public void setRazorpayPaymentId(String razorpayPaymentId) {
        this.razorpayPaymentId = razorpayPaymentId;
    }

    public String getRazorpaySignature() {
        return razorpaySignature;
    }

    public void setRazorpaySignature(String razorpaySignature) {
        this.razorpaySignature = razorpaySignature;
    }

    public String getReceipt() {
        return receipt;
    }

    public void setReceipt(String receipt) {
        this.receipt = receipt;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getFailureCode() {
        return failureCode;
    }

    public void setFailureCode(String failureCode) {
        this.failureCode = failureCode;
    }

    public String getFailureReason() {
        return failureReason;
    }

    public void setFailureReason(String failureReason) {
        this.failureReason = failureReason;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public LocalDateTime getPaidAt() {
        return paidAt;
    }

    public void setPaidAt(LocalDateTime paidAt) {
        this.paidAt = paidAt;
    }
}
