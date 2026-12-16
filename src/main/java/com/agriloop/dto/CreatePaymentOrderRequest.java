package com.agriloop.dto;

public class CreatePaymentOrderRequest {

    private Long purchaseRequestId;

    public Long getPurchaseRequestId() {
        return purchaseRequestId;
    }

    public void setPurchaseRequestId(Long purchaseRequestId) {
        this.purchaseRequestId = purchaseRequestId;
    }
}
