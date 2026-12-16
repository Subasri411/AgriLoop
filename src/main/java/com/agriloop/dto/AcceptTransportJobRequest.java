package com.agriloop.dto;

import java.math.BigDecimal;

public class AcceptTransportJobRequest {

    private BigDecimal transportationFee;

    public BigDecimal getTransportationFee() {
        return transportationFee;
    }

    public void setTransportationFee(BigDecimal transportationFee) {
        this.transportationFee = transportationFee;
    }
}
