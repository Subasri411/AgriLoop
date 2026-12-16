package com.agriloop.service;

import java.util.Map;

public interface RazorpayGatewayService {

    String getKeyId();

    String createOrder(long amountPaise, String currency, String receipt, Map<String, Object> notes);

    boolean verifySignature(String razorpayOrderId, String razorpayPaymentId, String razorpaySignature);
}
