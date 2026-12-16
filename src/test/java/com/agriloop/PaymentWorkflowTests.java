package com.agriloop;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;

import com.agriloop.controller.TransportJobController;
import com.agriloop.dto.AcceptTransportJobRequest;
import com.agriloop.dto.CreatePaymentOrderResponse;
import com.agriloop.dto.DemoPaymentCompleteRequest;
import com.agriloop.dto.PaymentFailureRequest;
import com.agriloop.dto.PaymentSummaryResponse;
import com.agriloop.dto.VerifyPaymentRequest;
import com.agriloop.model.PaymentTransaction;
import com.agriloop.model.PayoutAllocation;
import com.agriloop.model.PurchaseRequest;
import com.agriloop.model.ResidueListing;
import com.agriloop.model.TransportJob;
import com.agriloop.model.User;
import com.agriloop.repository.PaymentTransactionRepository;
import com.agriloop.repository.PayoutAllocationRepository;
import com.agriloop.repository.PurchaseRequestRepository;
import com.agriloop.repository.ResidueListingRepository;
import com.agriloop.repository.TransportJobRepository;
import com.agriloop.service.CurrentUserService;
import com.agriloop.service.HttpRazorpayGatewayService;
import com.agriloop.service.PaymentService;
import com.agriloop.service.PaymentService.PaymentException;
import com.agriloop.service.PaymentService.VerificationOutcome;
import com.agriloop.service.RazorpayGatewayService;

@ExtendWith(MockitoExtension.class)
class PaymentWorkflowTests {

    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;
    @Mock
    private PayoutAllocationRepository payoutAllocationRepository;
    @Mock
    private PurchaseRequestRepository purchaseRequestRepository;
    @Mock
    private ResidueListingRepository residueListingRepository;
    @Mock
    private TransportJobRepository transportJobRepository;
    @Mock
    private RazorpayGatewayService razorpayGatewayService;
    @Mock
    private CurrentUserService currentUserService;

    private PaymentService paymentService;
    private TransportJobController transportJobController;

    private User farmer;
    private User buyer;
    private User otherBuyer;
    private User collector;
    private ResidueListing listing;
    private PurchaseRequest purchaseRequest;
    private TransportJob transportJob;

    @BeforeEach
    void setUp() {
        paymentService = new PaymentService(
                paymentTransactionRepository,
                payoutAllocationRepository,
                purchaseRequestRepository,
                residueListingRepository,
                transportJobRepository,
                razorpayGatewayService,
                PaymentService.PROVIDER_RAZORPAY,
                new BigDecimal("100.00"),
                new BigDecimal("500.00"));

        transportJobController = new TransportJobController(
                transportJobRepository,
                purchaseRequestRepository,
                residueListingRepository,
                currentUserService,
                paymentService);

        farmer = createUser(10L, "Farmer One", "farmer@agriloop.test", "FARMER");
        buyer = createUser(20L, "BioFuel Buyer", "buyer@agriloop.test", "INDUSTRY");
        otherBuyer = createUser(21L, "Other Buyer", "other@agriloop.test", "INDUSTRY");
        collector = createUser(30L, "Collector One", "collector@agriloop.test", "COLLECTOR");

        listing = new ResidueListing();
        ReflectionTestUtils.setField(listing, "id", 100L);
        listing.setFarmerId(farmer.getId());
        listing.setResidueType("Rice Straw");
        listing.setQuantity(20.0);
        listing.setUnit("Tons");
        listing.setPricePerUnit(1200.0);
        listing.setAvailability("Available");

        purchaseRequest = new PurchaseRequest();
        ReflectionTestUtils.setField(purchaseRequest, "id", 200L);
        purchaseRequest.setResidueId(100L);
        purchaseRequest.setFarmerId(farmer.getId());
        purchaseRequest.setIndustryId(buyer.getId());
        purchaseRequest.setRequestedQuantity(2.5);
        purchaseRequest.setStatus("ACCEPTED");

        transportJob = new TransportJob();
        ReflectionTestUtils.setField(transportJob, "id", 300L);
        transportJob.setPurchaseRequestId(200L);
        transportJob.setCollectorId(collector.getId());
        transportJob.setStatus("ASSIGNED");
        transportJob.setTransportationFee(new BigDecimal("450.00"));
        transportJob.setPaymentStatus("PENDING");
    }

    @Test
    void razorpayHmacVerificationWorksAndRejectsLiveKeys() throws Exception {
        String testSecret = "test_secret_1234567890";
        HttpRazorpayGatewayService gateway = new HttpRazorpayGatewayService(
                "rzp_test_abc123",
                testSecret,
                "https://api.razorpay.com/v1");

        String orderId = "order_test_001";
        String paymentId = "pay_test_001";
        String validSignature = hmacSha256(orderId + "|" + paymentId, testSecret);

        assertTrue(gateway.verifySignature(orderId, paymentId, validSignature));
        assertFalse(gateway.verifySignature(orderId, paymentId, "tampered_signature"));
        assertFalse(gateway.verifySignature(orderId, "pay_other", validSignature));

        HttpRazorpayGatewayService liveGateway = new HttpRazorpayGatewayService(
                "rzp_live_abc123",
                testSecret,
                "https://api.razorpay.com/v1");

        assertThrows(IllegalStateException.class, liveGateway::getKeyId);
    }

    @Test
    void createOrderCalculatesAmountsInPaiseAndEnforcesOwnership() {
        when(purchaseRequestRepository.findById(200L)).thenReturn(Optional.of(purchaseRequest));
        when(transportJobRepository.findByPurchaseRequestId(200L)).thenReturn(Optional.of(transportJob));
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID")).thenReturn(false);
        when(residueListingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(razorpayGatewayService.getKeyId()).thenReturn("rzp_test_key");
        when(razorpayGatewayService.createOrder(eq(355000L), eq("INR"), anyString(), anyMap()))
                .thenReturn("order_rzp_355000");
        when(paymentTransactionRepository.save(any(PaymentTransaction.class)))
                .thenAnswer(inv -> {
                    PaymentTransaction tx = inv.getArgument(0);
                    ReflectionTestUtils.setField(tx, "id", 400L);
                    return tx;
                });

        // 2.5 * 1200 = 3000.00 + 450.00 + 100.00 = 3550.00 INR = 355000 paise
        CreatePaymentOrderResponse response = paymentService.createRazorpayOrder(200L, buyer);

        assertEquals("rzp_test_key", response.razorpayKeyId());
        assertEquals("order_rzp_355000", response.razorpayOrderId());
        assertEquals(355000L, response.amountPaise());
        assertEquals(new BigDecimal("3000.00"), response.residueAmountInr());
        assertEquals(new BigDecimal("450.00"), response.transportFeeInr());
        assertEquals(new BigDecimal("100.00"), response.serviceFeeInr());
        assertEquals(new BigDecimal("3550.00"), response.totalAmountInr());

        PaymentException forbidden = assertThrows(PaymentException.class,
                () -> paymentService.createRazorpayOrder(200L, otherBuyer));
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatus());
    }

    @Test
    void verificationSuccessCreatesPendingPayoutsAndPreventsDuplicates() {
        PaymentTransaction tx = new PaymentTransaction();
        ReflectionTestUtils.setField(tx, "id", 400L);
        tx.setPurchaseRequestId(200L);
        tx.setTransportJobId(300L);
        tx.setIndustryId(buyer.getId());
        tx.setFarmerId(farmer.getId());
        tx.setCollectorId(collector.getId());
        tx.setResidueAmountPaise(300000L);
        tx.setTransportFeePaise(45000L);
        tx.setServiceFeePaise(10000L);
        tx.setTotalAmountPaise(355000L);
        tx.setResidueAmountInr(new BigDecimal("3000.00"));
        tx.setTransportFeeInr(new BigDecimal("450.00"));
        tx.setServiceFeeInr(new BigDecimal("100.00"));
        tx.setTotalAmountInr(new BigDecimal("3550.00"));
        tx.setCurrency("INR");
        tx.setPaymentProvider(PaymentService.PROVIDER_RAZORPAY);
        tx.setRazorpayOrderId("order_rzp_355000");
        tx.setStatus("CREATED");

        List<PayoutAllocation> savedAllocations = new ArrayList<>();

        when(paymentTransactionRepository.findByRazorpayOrderId("order_rzp_355000"))
                .thenReturn(Optional.of(tx));
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID"))
                .thenReturn(false);
        when(paymentTransactionRepository.findByRazorpayPaymentId("pay_rzp_001"))
                .thenReturn(Optional.empty());
        when(purchaseRequestRepository.findById(200L)).thenReturn(Optional.of(purchaseRequest));
        when(transportJobRepository.findById(300L)).thenReturn(Optional.of(transportJob));
        when(transportJobRepository.findByPurchaseRequestId(200L)).thenReturn(Optional.of(transportJob));
        when(residueListingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(razorpayGatewayService.verifySignature("order_rzp_355000", "pay_rzp_001", "valid_sig"))
                .thenReturn(true);
        when(paymentTransactionRepository.save(any(PaymentTransaction.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(payoutAllocationRepository.existsByPaymentTransactionIdAndRecipientRole(anyLong(), anyString()))
                .thenReturn(false);
        when(payoutAllocationRepository.save(any(PayoutAllocation.class)))
                .thenAnswer(inv -> {
                    PayoutAllocation alloc = inv.getArgument(0);
                    ReflectionTestUtils.setField(alloc, "id", (long) (savedAllocations.size() + 1));
                    savedAllocations.add(alloc);
                    return alloc;
                });

        VerifyPaymentRequest verifyReq = new VerifyPaymentRequest();
        verifyReq.setRazorpayOrderId("order_rzp_355000");
        verifyReq.setRazorpayPaymentId("pay_rzp_001");
        verifyReq.setRazorpaySignature("valid_sig");

        VerificationOutcome outcome = paymentService.verifyRazorpayPayment(verifyReq, buyer);

        assertTrue(outcome.verified());
        assertEquals("PAID", tx.getStatus());
        assertEquals("PAID", transportJob.getPaymentStatus());
        assertEquals(3, savedAllocations.size());

        PayoutAllocation farmerAlloc = savedAllocations.stream()
                .filter(a -> "FARMER".equals(a.getRecipientRole())).findFirst().orElseThrow();
        PayoutAllocation collectorAlloc = savedAllocations.stream()
                .filter(a -> "COLLECTOR".equals(a.getRecipientRole())).findFirst().orElseThrow();
        PayoutAllocation platformAlloc = savedAllocations.stream()
                .filter(a -> "AGRILOOP_PLATFORM".equals(a.getRecipientRole())).findFirst().orElseThrow();

        assertEquals("PENDING", farmerAlloc.getStatus());
        assertEquals(new BigDecimal("3000.00"), farmerAlloc.getAmountInr());
        assertEquals("PENDING", collectorAlloc.getStatus());
        assertEquals(new BigDecimal("450.00"), collectorAlloc.getAmountInr());
        assertEquals("RECORDED", platformAlloc.getStatus());
        assertEquals(new BigDecimal("100.00"), platformAlloc.getAmountInr());

        // Duplicate order creation must be blocked once PAID
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID"))
                .thenReturn(true);
        PaymentException dupOrderEx = assertThrows(PaymentException.class,
                () -> paymentService.createRazorpayOrder(200L, buyer));
        assertEquals(HttpStatus.CONFLICT, dupOrderEx.getStatus());

        // Duplicate verification must be blocked once PAID
        PaymentException dupVerifyEx = assertThrows(PaymentException.class,
                () -> paymentService.verifyRazorpayPayment(verifyReq, buyer));
        assertEquals(HttpStatus.CONFLICT, dupVerifyEx.getStatus());
    }

    @Test
    void invalidSignatureAndCancellationPersistFailureWithoutPayouts() {
        PaymentTransaction tx = new PaymentTransaction();
        ReflectionTestUtils.setField(tx, "id", 401L);
        tx.setPurchaseRequestId(200L);
        tx.setTransportJobId(300L);
        tx.setIndustryId(buyer.getId());
        tx.setFarmerId(farmer.getId());
        tx.setCollectorId(collector.getId());
        tx.setPaymentProvider(PaymentService.PROVIDER_RAZORPAY);
        tx.setRazorpayOrderId("order_fail_01");
        tx.setStatus("CREATED");

        when(paymentTransactionRepository.findByRazorpayOrderId("order_fail_01"))
                .thenReturn(Optional.of(tx));
        when(paymentTransactionRepository.findTopByPurchaseRequestIdOrderByCreatedAtDesc(200L))
                .thenReturn(Optional.of(tx));
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID"))
                .thenReturn(false);
        when(paymentTransactionRepository.findByRazorpayPaymentId("pay_bad"))
                .thenReturn(Optional.empty());
        when(purchaseRequestRepository.findById(200L)).thenReturn(Optional.of(purchaseRequest));
        when(transportJobRepository.findById(300L)).thenReturn(Optional.of(transportJob));
        when(transportJobRepository.findByPurchaseRequestId(200L)).thenReturn(Optional.of(transportJob));
        when(residueListingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(razorpayGatewayService.verifySignature("order_fail_01", "pay_bad", "bad_sig"))
                .thenReturn(false);
        when(paymentTransactionRepository.save(any(PaymentTransaction.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        VerifyPaymentRequest badReq = new VerifyPaymentRequest();
        badReq.setRazorpayOrderId("order_fail_01");
        badReq.setRazorpayPaymentId("pay_bad");
        badReq.setRazorpaySignature("bad_sig");

        VerificationOutcome outcome = paymentService.verifyRazorpayPayment(badReq, buyer);

        assertFalse(outcome.verified());
        assertEquals("FAILED", tx.getStatus());
        assertEquals("FAILED", transportJob.getPaymentStatus());
        verify(payoutAllocationRepository, never()).save(any());

        // Test buyer cancellation recording
        PaymentFailureRequest cancelReq = new PaymentFailureRequest();
        cancelReq.setRazorpayOrderId("order_fail_01");
        cancelReq.setCancelled(true);
        cancelReq.setFailureCode("CHECKOUT_CANCELLED");
        cancelReq.setFailureReason("Closed checkout modal");

        PaymentSummaryResponse cancelledSummary =
                paymentService.recordPaymentFailureOrCancellation(cancelReq, buyer);
        assertEquals("CANCELLED", cancelledSummary.paymentStatus());
        assertEquals("CANCELLED", transportJob.getPaymentStatus());
    }

    @Test
    void transportPickupBlockedBeforePaymentAndPayoutsEligibleOnlyAfterDeliveryConfirm() {
        // 1. Collector accepts job and establishes fee
        transportJob.setStatus("AVAILABLE");
        transportJob.setCollectorId(null);
        transportJob.setTransportationFee(null);

        when(currentUserService.getCurrentUser()).thenReturn(collector);
        when(transportJobRepository.findById(300L)).thenReturn(Optional.of(transportJob));
        when(transportJobRepository.save(any(TransportJob.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        AcceptTransportJobRequest acceptBody = new AcceptTransportJobRequest();
        acceptBody.setTransportationFee(new BigDecimal("475.00"));
        ResponseEntity<?> acceptResp =
                transportJobController.acceptJob(300L, collector.getId(), acceptBody);

        assertEquals(HttpStatus.OK, acceptResp.getStatusCode());
        assertEquals("ASSIGNED", transportJob.getStatus());
        assertEquals(new BigDecimal("475.00"), transportJob.getTransportationFee());
        assertEquals("PENDING", transportJob.getPaymentStatus());

        // 2. Pickup must be rejected before buyer pays
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID"))
                .thenReturn(false);

        ResponseEntity<?> blockedPickup =
                transportJobController.confirmPickup(300L, collector.getId());
        assertEquals(HttpStatus.BAD_REQUEST, blockedPickup.getStatusCode());
        assertEquals("ASSIGNED", transportJob.getStatus());

        // 3. After buyer pays, pickup and delivery succeed
        transportJob.setPaymentStatus("PAID");
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID"))
                .thenReturn(true);

        ResponseEntity<?> allowedPickup =
                transportJobController.confirmPickup(300L, collector.getId());
        assertEquals(HttpStatus.OK, allowedPickup.getStatusCode());
        assertEquals("IN_TRANSIT", transportJob.getStatus());

        ResponseEntity<?> delivered =
                transportJobController.confirmDelivery(300L, collector.getId());
        assertEquals(HttpStatus.OK, delivered.getStatusCode());
        assertEquals("DELIVERED_PENDING_CONFIRMATION", transportJob.getStatus());

        // 4. Industry buyer confirms delivery -> Farmer & Collector payouts become ELIGIBLE
        PayoutAllocation farmerAlloc = new PayoutAllocation();
        farmerAlloc.setRecipientRole("FARMER");
        farmerAlloc.setStatus("PENDING");

        PayoutAllocation collectorAlloc = new PayoutAllocation();
        collectorAlloc.setRecipientRole("COLLECTOR");
        collectorAlloc.setStatus("PENDING");

        PayoutAllocation platformAlloc = new PayoutAllocation();
        platformAlloc.setRecipientRole("AGRILOOP_PLATFORM");
        platformAlloc.setStatus("RECORDED");

        when(currentUserService.getCurrentUser()).thenReturn(buyer);
        when(purchaseRequestRepository.findById(200L)).thenReturn(Optional.of(purchaseRequest));
        when(residueListingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(payoutAllocationRepository.findByPurchaseRequestIdOrderByIdAsc(200L))
                .thenReturn(List.of(farmerAlloc, collectorAlloc, platformAlloc));

        ResponseEntity<?> confirmed =
                transportJobController.confirmIndustryDelivery(300L, buyer.getId());
        assertEquals(HttpStatus.OK, confirmed.getStatusCode());
        assertEquals("COMPLETED", transportJob.getStatus());
        assertEquals(17.5, listing.getQuantity(), 0.0001);
        assertEquals("Available", listing.getAvailability());
        assertTrue(Boolean.TRUE.equals(transportJob.getQuantityDeducted()));
        assertEquals("ELIGIBLE", farmerAlloc.getStatus());
        assertEquals("ELIGIBLE", collectorAlloc.getStatus());
        assertEquals("RECORDED", platformAlloc.getStatus());
        assertNotNull(farmerAlloc.getEligibleAt());
        assertNotNull(collectorAlloc.getEligibleAt());
    }

    @Test
    void configurableServiceFeeIsAppliedAndPaidOrderCannotBeMarkedFailed() {
        PaymentService customFeeService = new PaymentService(
                paymentTransactionRepository,
                payoutAllocationRepository,
                purchaseRequestRepository,
                residueListingRepository,
                transportJobRepository,
                razorpayGatewayService,
                PaymentService.PROVIDER_RAZORPAY,
                new BigDecimal("150.00"),
                new BigDecimal("500.00"));

        when(purchaseRequestRepository.findById(200L)).thenReturn(Optional.of(purchaseRequest));
        when(transportJobRepository.findByPurchaseRequestId(200L)).thenReturn(Optional.of(transportJob));
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID")).thenReturn(false);
        when(residueListingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(razorpayGatewayService.getKeyId()).thenReturn("rzp_test_key");
        when(razorpayGatewayService.createOrder(eq(360000L), eq("INR"), anyString(), anyMap()))
                .thenReturn("order_custom_fee");
        when(paymentTransactionRepository.save(any(PaymentTransaction.class)))
                .thenAnswer(inv -> {
                    PaymentTransaction tx = inv.getArgument(0);
                    ReflectionTestUtils.setField(tx, "id", 402L);
                    return tx;
                });

        CreatePaymentOrderResponse order = customFeeService.createRazorpayOrder(200L, buyer);
        assertEquals(new BigDecimal("150.00"), order.serviceFeeInr());
        assertEquals(new BigDecimal("3600.00"), order.totalAmountInr());
        assertEquals(360000L, order.amountPaise());

        PaymentTransaction paidTx = new PaymentTransaction();
        paidTx.setPurchaseRequestId(200L);
        paidTx.setIndustryId(buyer.getId());
        paidTx.setRazorpayOrderId("order_already_paid");
        paidTx.setStatus("PAID");

        when(paymentTransactionRepository.findByRazorpayOrderId("order_already_paid"))
                .thenReturn(Optional.of(paidTx));

        PaymentFailureRequest failReq = new PaymentFailureRequest();
        failReq.setRazorpayOrderId("order_already_paid");
        failReq.setCancelled(true);

        PaymentException conflict = assertThrows(PaymentException.class,
                () -> customFeeService.recordPaymentFailureOrCancellation(failReq, buyer));
        assertEquals(HttpStatus.CONFLICT, conflict.getStatus());
    }

    @Test
    void demoProviderSupportsSimulatedSuccessFailureOwnershipAndBlocksWhenRazorpayActive() {
        PaymentService demoService = new PaymentService(
                paymentTransactionRepository,
                payoutAllocationRepository,
                purchaseRequestRepository,
                residueListingRepository,
                transportJobRepository,
                razorpayGatewayService,
                new BigDecimal("100.00"),
                new BigDecimal("500.00"));

        assertEquals(PaymentService.PROVIDER_DEMO, demoService.getPaymentProvider());

        when(purchaseRequestRepository.findById(200L)).thenReturn(Optional.of(purchaseRequest));
        when(transportJobRepository.findByPurchaseRequestId(200L)).thenReturn(Optional.of(transportJob));
        when(transportJobRepository.findById(300L)).thenReturn(Optional.of(transportJob));
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(200L, "PAID"))
                .thenReturn(false);
        when(residueListingRepository.findById(100L)).thenReturn(Optional.of(listing));

        List<PaymentTransaction> savedTxStore = new ArrayList<>();
        when(paymentTransactionRepository.save(any(PaymentTransaction.class)))
                .thenAnswer(inv -> {
                    PaymentTransaction tx = inv.getArgument(0);
                    if (tx.getId() == null) {
                        ReflectionTestUtils.setField(tx, "id", (long) (500 + savedTxStore.size()));
                    }
                    savedTxStore.add(tx);
                    return tx;
                });

        CreatePaymentOrderResponse demoOrder = demoService.createRazorpayOrder(200L, buyer);
        assertEquals(PaymentService.PROVIDER_DEMO, demoOrder.paymentProvider());
        assertNull(demoOrder.razorpayKeyId());
        assertTrue(demoOrder.razorpayOrderId().startsWith("demo_order_200_"));
        verifyNoInteractions(razorpayGatewayService);

        PaymentTransaction demoTx = savedTxStore.get(0);
        when(paymentTransactionRepository.findByRazorpayOrderId(demoOrder.razorpayOrderId()))
                .thenReturn(Optional.of(demoTx));
        when(paymentTransactionRepository.findTopByPurchaseRequestIdOrderByCreatedAtDesc(200L))
                .thenReturn(Optional.of(demoTx));

        // Wrong buyer cannot complete demo payment
        DemoPaymentCompleteRequest wrongBuyerReq = new DemoPaymentCompleteRequest();
        wrongBuyerReq.setOrderId(demoOrder.razorpayOrderId());
        wrongBuyerReq.setSuccess(true);
        PaymentException forbidden = assertThrows(PaymentException.class,
                () -> demoService.completeDemoPayment(wrongBuyerReq, otherBuyer));
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatus());

        // Simulated failure marks transaction & transport job FAILED with no payouts
        DemoPaymentCompleteRequest failReq = new DemoPaymentCompleteRequest();
        failReq.setOrderId(demoOrder.razorpayOrderId());
        failReq.setSuccess(false);
        PaymentSummaryResponse failedSummary = demoService.completeDemoPayment(failReq, buyer);
        assertEquals("FAILED", failedSummary.paymentStatus());
        assertEquals("FAILED", transportJob.getPaymentStatus());
        assertEquals(PaymentService.PROVIDER_DEMO, failedSummary.paymentProvider());
        verify(payoutAllocationRepository, never()).save(any());

        // Simulated success marks PAID, generates demo_pay_ ID, creates PENDING payouts
        List<PayoutAllocation> demoPayouts = new ArrayList<>();
        when(payoutAllocationRepository.existsByPaymentTransactionIdAndRecipientRole(anyLong(), anyString()))
                .thenReturn(false);
        when(payoutAllocationRepository.save(any(PayoutAllocation.class)))
                .thenAnswer(inv -> {
                    PayoutAllocation alloc = inv.getArgument(0);
                    ReflectionTestUtils.setField(alloc, "id", (long) (demoPayouts.size() + 1));
                    demoPayouts.add(alloc);
                    return alloc;
                });
        when(paymentTransactionRepository.findTopByPurchaseRequestIdAndStatusOrderByCreatedAtDesc(200L, "PAID"))
                .thenReturn(Optional.of(demoTx));

        DemoPaymentCompleteRequest successReq = new DemoPaymentCompleteRequest();
        successReq.setOrderId(demoOrder.razorpayOrderId());
        successReq.setSuccess(true);
        PaymentSummaryResponse paidSummary = demoService.completeDemoPayment(successReq, buyer);

        assertTrue(paidSummary.paid());
        assertEquals("PAID", paidSummary.paymentStatus());
        assertEquals("PAID", transportJob.getPaymentStatus());
        assertTrue(paidSummary.razorpayPaymentId().startsWith("demo_pay_"));
        assertEquals(3, demoPayouts.size());
        assertEquals("PENDING", demoPayouts.get(0).getStatus());
        assertEquals("PENDING", demoPayouts.get(1).getStatus());
        assertEquals("RECORDED", demoPayouts.get(2).getStatus());

        // Demo endpoint must be rejected when RAZORPAY provider is active
        PaymentException disabledInRazorpayMode = assertThrows(PaymentException.class,
                () -> paymentService.completeDemoPayment(successReq, buyer));
        assertEquals(HttpStatus.FORBIDDEN, disabledInRazorpayMode.getStatus());

        // Invalid provider config must be rejected
        assertThrows(IllegalArgumentException.class, () -> new PaymentService(
                paymentTransactionRepository,
                payoutAllocationRepository,
                purchaseRequestRepository,
                residueListingRepository,
                transportJobRepository,
                razorpayGatewayService,
                "INVALID_PROVIDER",
                new BigDecimal("100.00"),
                new BigDecimal("500.00")));
    }

    private static User createUser(Long id, String name, String email, String role) {
        User u = new User();
        ReflectionTestUtils.setField(u, "id", id);
        u.setName(name);
        u.setEmail(email);
        u.setRole(role);
        return u;
    }

    private static String hmacSha256(String data, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] bytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
