package com.agriloop.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Service
public class HttpRazorpayGatewayService implements RazorpayGatewayService {

    private final String keyId;
    private final String keySecret;
    private final String apiBaseUrl;
    private final RestClient restClient;

    public HttpRazorpayGatewayService(
            @Value("${razorpay.key-id:}") String keyId,
            @Value("${razorpay.key-secret:}") String keySecret,
            @Value("${razorpay.api-base-url:https://api.razorpay.com/v1}") String apiBaseUrl) {
        this.keyId = keyId == null ? "" : keyId.trim();
        this.keySecret = keySecret == null ? "" : keySecret.trim();
        this.apiBaseUrl = apiBaseUrl == null ? "https://api.razorpay.com/v1" : apiBaseUrl.trim();
        this.restClient = RestClient.create();
    }

    @Override
    public String getKeyId() {
        ensureTestCredentialsConfigured();
        return keyId;
    }

    @Override
    @SuppressWarnings("unchecked")
    public String createOrder(
            long amountPaise,
            String currency,
            String receipt,
            Map<String, Object> notes) {

        ensureTestCredentialsConfigured();

        if (amountPaise <= 0) {
            throw new IllegalArgumentException("Order amount must be greater than zero paise.");
        }

        String credentials = keyId + ":" + keySecret;
        String basicAuth = "Basic " + Base64.getEncoder()
                .encodeToString(credentials.getBytes(StandardCharsets.UTF_8));

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("amount", amountPaise);
        payload.put("currency", currency);
        payload.put("receipt", receipt);
        if (notes != null && !notes.isEmpty()) {
            payload.put("notes", notes);
        }

        try {
            Map<String, Object> response = restClient.post()
                    .uri(apiBaseUrl + "/orders")
                    .header("Authorization", basicAuth)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            if (response == null || response.get("id") == null) {
                throw new IllegalStateException("Razorpay did not return an order ID.");
            }

            return String.valueOf(response.get("id"));
        } catch (RestClientResponseException ex) {
            throw new IllegalStateException(
                    "Razorpay order creation failed (HTTP " + ex.getStatusCode().value()
                            + "): " + ex.getResponseBodyAsString(),
                    ex);
        } catch (Exception ex) {
            if (ex instanceof IllegalStateException) {
                throw (IllegalStateException) ex;
            }
            throw new IllegalStateException(
                    "Unable to reach Razorpay API: " + ex.getMessage(), ex);
        }
    }

    @Override
    public boolean verifySignature(
            String razorpayOrderId,
            String razorpayPaymentId,
            String razorpaySignature) {

        ensureTestCredentialsConfigured();

        if (razorpayOrderId == null || razorpayOrderId.isBlank()
                || razorpayPaymentId == null || razorpayPaymentId.isBlank()
                || razorpaySignature == null || razorpaySignature.isBlank()) {
            return false;
        }

        String payload = razorpayOrderId.trim() + "|" + razorpayPaymentId.trim();

        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(
                    keySecret.getBytes(StandardCharsets.UTF_8),
                    "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] digest = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));

            StringBuilder hexBuilder = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hexBuilder.append(String.format("%02x", b));
            }
            String expectedSignature = hexBuilder.toString();

            return MessageDigest.isEqual(
                    expectedSignature.getBytes(StandardCharsets.UTF_8),
                    razorpaySignature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute Razorpay HMAC-SHA256 signature.", ex);
        }
    }

    private void ensureTestCredentialsConfigured() {
        if (keyId.isBlank() || keySecret.isBlank()) {
            throw new IllegalStateException(
                    "Razorpay Test Mode credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the backend.");
        }
        if (keyId.startsWith("rzp_live_")) {
            throw new IllegalStateException(
                    "Live Razorpay keys are not permitted. Configure a Razorpay Test Mode key (rzp_test_...).");
        }
    }
}
