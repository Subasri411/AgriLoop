package com.agriloop.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.agriloop.dto.CreatePaymentOrderResponse;
import com.agriloop.dto.DemoPaymentCompleteRequest;
import com.agriloop.dto.PaymentFailureRequest;
import com.agriloop.dto.PaymentSummaryResponse;
import com.agriloop.dto.PayoutAllocationResponse;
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

@Service
public class PaymentService {

    public static final String PROVIDER_DEMO = "DEMO";
    public static final String PROVIDER_RAZORPAY = "RAZORPAY";

    public static final String STATUS_CREATED = "CREATED";
    public static final String STATUS_PAID = "PAID";
    public static final String STATUS_FAILED = "FAILED";
    public static final String STATUS_CANCELLED = "CANCELLED";

    public static final String PAYOUT_PENDING = "PENDING";
    public static final String PAYOUT_ELIGIBLE = "ELIGIBLE";
    public static final String PAYOUT_RECORDED = "RECORDED";

    public static final String ROLE_FARMER = "FARMER";
    public static final String ROLE_COLLECTOR = "COLLECTOR";
    public static final String ROLE_PLATFORM = "AGRILOOP_PLATFORM";

    private final PaymentTransactionRepository paymentTransactionRepository;
    private final PayoutAllocationRepository payoutAllocationRepository;
    private final PurchaseRequestRepository purchaseRequestRepository;
    private final ResidueListingRepository residueListingRepository;
    private final TransportJobRepository transportJobRepository;
    private final RazorpayGatewayService razorpayGatewayService;

    private final String paymentProvider;
    private final BigDecimal serviceFeeInr;
    private final BigDecimal defaultTransportFeeInr;

    public PaymentService(
            PaymentTransactionRepository paymentTransactionRepository,
            PayoutAllocationRepository payoutAllocationRepository,
            PurchaseRequestRepository purchaseRequestRepository,
            ResidueListingRepository residueListingRepository,
            TransportJobRepository transportJobRepository,
            RazorpayGatewayService razorpayGatewayService,
            BigDecimal serviceFeeInr,
            BigDecimal defaultTransportFeeInr) {
        this(
                paymentTransactionRepository,
                payoutAllocationRepository,
                purchaseRequestRepository,
                residueListingRepository,
                transportJobRepository,
                razorpayGatewayService,
                PROVIDER_DEMO,
                serviceFeeInr,
                defaultTransportFeeInr);
    }

    @Autowired
    public PaymentService(
            PaymentTransactionRepository paymentTransactionRepository,
            PayoutAllocationRepository payoutAllocationRepository,
            PurchaseRequestRepository purchaseRequestRepository,
            ResidueListingRepository residueListingRepository,
            TransportJobRepository transportJobRepository,
            RazorpayGatewayService razorpayGatewayService,
            @Value("${agriloop.payment.provider:DEMO}") String paymentProvider,
            @Value("${agriloop.payment.service-fee-inr:100.00}") BigDecimal serviceFeeInr,
            @Value("${agriloop.transport.default-fee-inr:500.00}") BigDecimal defaultTransportFeeInr) {

        this.paymentTransactionRepository = paymentTransactionRepository;
        this.payoutAllocationRepository = payoutAllocationRepository;
        this.purchaseRequestRepository = purchaseRequestRepository;
        this.residueListingRepository = residueListingRepository;
        this.transportJobRepository = transportJobRepository;
        this.razorpayGatewayService = razorpayGatewayService;
        this.paymentProvider = normalizeProvider(paymentProvider);
        this.serviceFeeInr = normalizeCurrency(serviceFeeInr, new BigDecimal("100.00"));
        this.defaultTransportFeeInr = normalizeCurrency(defaultTransportFeeInr, new BigDecimal("500.00"));
    }

    public Map<String, Object> getPublicPaymentConfig() {
        return Map.of(
                "paymentProvider", paymentProvider,
                "serviceFeeInr", serviceFeeInr,
                "defaultTransportFeeInr", defaultTransportFeeInr,
                "currency", "INR");
    }

    public String getPaymentProvider() {
        return paymentProvider;
    }

    public BigDecimal getDefaultTransportFeeInr() {
        return defaultTransportFeeInr;
    }

    public BigDecimal getServiceFeeInr() {
        return serviceFeeInr;
    }

    public List<PaymentSummaryResponse> getIndustryPaymentSummaries(Long industryId, User currentUser) {
        if (!"INDUSTRY".equalsIgnoreCase(currentUser.getRole())
                || !currentUser.getId().equals(industryId)) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "You can only view payment summaries for your own orders.");
        }

        List<PurchaseRequest> requests = purchaseRequestRepository.findByIndustryId(currentUser.getId());
        return requests.stream()
                .filter(req -> "ACCEPTED".equalsIgnoreCase(req.getStatus()))
                .map(req -> buildSummary(req, currentUser))
                .toList();
    }

    public PaymentSummaryResponse getPaymentSummaryForRequest(Long purchaseRequestId, User currentUser) {
        PurchaseRequest request = purchaseRequestRepository.findById(purchaseRequestId)
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Purchase request not found."));

        TransportJob job = transportJobRepository.findByPurchaseRequestId(purchaseRequestId).orElse(null);
        authorizeRequestViewer(request, job, currentUser);
        return buildSummary(request, currentUser);
    }

    @Transactional
    public CreatePaymentOrderResponse createRazorpayOrder(Long purchaseRequestId, User currentUser) {
        if (purchaseRequestId == null || purchaseRequestId <= 0) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "A valid purchaseRequestId is required.");
        }

        if (!"INDUSTRY".equalsIgnoreCase(currentUser.getRole())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "Only industry buyers can initiate order payments.");
        }

        PurchaseRequest request = purchaseRequestRepository.findById(purchaseRequestId)
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Purchase request not found."));

        if (!currentUser.getId().equals(request.getIndustryId())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "You can only pay for your own purchase requests.");
        }

        if (!"ACCEPTED".equalsIgnoreCase(request.getStatus())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "Payment can only be initiated after the farmer accepts the purchase request.");
        }

        TransportJob job = transportJobRepository.findByPurchaseRequestId(purchaseRequestId)
                .orElseThrow(() -> new PaymentException(HttpStatus.BAD_REQUEST,
                        "Transport job has not been created for this purchase request yet."));

        if (job.getCollectorId() == null || "AVAILABLE".equalsIgnoreCase(job.getStatus())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "A collector must accept the transport job first to establish the transportation fee.");
        }

        if (paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(purchaseRequestId, STATUS_PAID)) {
            throw new PaymentException(HttpStatus.CONFLICT,
                    "Payment has already been completed for this purchase request.");
        }

        if ("COMPLETED".equalsIgnoreCase(job.getStatus())
                || "DELIVERED_PENDING_CONFIRMATION".equalsIgnoreCase(job.getStatus())
                || "IN_TRANSIT".equalsIgnoreCase(job.getStatus())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "Payment must be completed before pickup and delivery.");
        }

        ResidueListing listing = residueListingRepository.findById(request.getResidueId())
                .orElseThrow(() -> new PaymentException(HttpStatus.BAD_REQUEST,
                        "Associated residue listing could not be found."));

        FeeBreakdown breakdown = calculateBreakdown(request, listing, job);

        String receipt = "ag_req_" + request.getId() + "_job_" + job.getId()
                + "_" + (System.currentTimeMillis() % 1000000);
        if (receipt.length() > 40) {
            receipt = receipt.substring(0, 40);
        }

        Map<String, Object> notes = new LinkedHashMap<>();
        notes.put("purchaseRequestId", String.valueOf(request.getId()));
        notes.put("transportJobId", String.valueOf(job.getId()));
        notes.put("industryId", String.valueOf(currentUser.getId()));
        notes.put("farmerId", String.valueOf(request.getFarmerId()));
        notes.put("collectorId", String.valueOf(job.getCollectorId()));

        String orderId;
        String razorpayKeyId = null;

        if (PROVIDER_DEMO.equals(paymentProvider)) {
            orderId = "demo_order_" + request.getId() + "_"
                    + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        } else {
            try {
                razorpayKeyId = razorpayGatewayService.getKeyId();
                orderId = razorpayGatewayService.createOrder(
                        breakdown.totalAmountPaise(),
                        "INR",
                        receipt,
                        notes);
            } catch (IllegalStateException ex) {
                throw new PaymentException(HttpStatus.BAD_GATEWAY, ex.getMessage());
            }
        }

        LocalDateTime now = LocalDateTime.now();
        PaymentTransaction tx = new PaymentTransaction();
        tx.setPurchaseRequestId(request.getId());
        tx.setTransportJobId(job.getId());
        tx.setIndustryId(currentUser.getId());
        tx.setFarmerId(request.getFarmerId());
        tx.setCollectorId(job.getCollectorId());
        tx.setResidueAmountPaise(breakdown.residueAmountPaise());
        tx.setTransportFeePaise(breakdown.transportFeePaise());
        tx.setServiceFeePaise(breakdown.serviceFeePaise());
        tx.setTotalAmountPaise(breakdown.totalAmountPaise());
        tx.setResidueAmountInr(breakdown.residueAmountInr());
        tx.setTransportFeeInr(breakdown.transportFeeInr());
        tx.setServiceFeeInr(breakdown.serviceFeeInr());
        tx.setTotalAmountInr(breakdown.totalAmountInr());
        tx.setCurrency("INR");
        tx.setPaymentProvider(paymentProvider);
        tx.setRazorpayOrderId(orderId);
        tx.setReceipt(receipt);
        tx.setStatus(STATUS_CREATED);
        tx.setCreatedAt(now);
        tx.setUpdatedAt(now);

        PaymentTransaction saved = paymentTransactionRepository.save(tx);

        if (job.getTransportationFee() == null) {
            job.setTransportationFee(breakdown.transportFeeInr());
        }
        if (job.getPaymentStatus() == null || job.getPaymentStatus().isBlank()) {
            job.setPaymentStatus(PAYOUT_PENDING);
        }
        transportJobRepository.save(job);

        return new CreatePaymentOrderResponse(
                saved.getId(),
                saved.getPurchaseRequestId(),
                saved.getTransportJobId(),
                saved.getPaymentProvider(),
                razorpayKeyId,
                saved.getRazorpayOrderId(),
                saved.getTotalAmountPaise(),
                saved.getCurrency(),
                saved.getResidueAmountInr(),
                saved.getTransportFeeInr(),
                saved.getServiceFeeInr(),
                saved.getTotalAmountInr(),
                currentUser.getName(),
                currentUser.getEmail(),
                currentUser.getPhone());
    }

    @Transactional
    public PaymentSummaryResponse completeDemoPayment(
            DemoPaymentCompleteRequest req,
            User currentUser) {

        if (!PROVIDER_DEMO.equals(paymentProvider)) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "Demo payment endpoint is disabled when payment provider is set to "
                            + paymentProvider + ".");
        }

        if (!"INDUSTRY".equalsIgnoreCase(currentUser.getRole())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "Only industry buyers can complete demo payments.");
        }

        if (req == null || isBlank(req.getOrderId())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "orderId is required.");
        }

        String orderId = req.getOrderId().trim();
        PaymentTransaction tx = paymentTransactionRepository.findByRazorpayOrderId(orderId)
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Demo payment order not found: " + orderId));

        if (!currentUser.getId().equals(tx.getIndustryId())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "You can only complete demo payments belonging to your own account.");
        }

        if (!PROVIDER_DEMO.equalsIgnoreCase(tx.getPaymentProvider())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "Only orders created in DEMO mode can be completed via the demo endpoint.");
        }

        if (STATUS_PAID.equalsIgnoreCase(tx.getStatus())
                || paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(
                        tx.getPurchaseRequestId(), STATUS_PAID)) {
            throw new PaymentException(HttpStatus.CONFLICT,
                    "Payment has already been completed for this purchase request.");
        }

        PurchaseRequest request = purchaseRequestRepository.findById(tx.getPurchaseRequestId())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Associated purchase request not found."));

        TransportJob job = transportJobRepository.findById(tx.getTransportJobId())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Associated transport job not found."));

        LocalDateTime now = LocalDateTime.now();

        if (req.isSuccess()) {
            String demoPaymentId = "demo_pay_"
                    + UUID.randomUUID().toString().replace("-", "").substring(0, 12);

            tx.setStatus(STATUS_PAID);
            tx.setRazorpayPaymentId(demoPaymentId);
            tx.setRazorpaySignature(null);
            tx.setFailureCode(null);
            tx.setFailureReason(null);
            tx.setPaidAt(now);
            tx.setUpdatedAt(now);
            PaymentTransaction savedTx = paymentTransactionRepository.save(tx);

            job.setPaymentStatus(STATUS_PAID);
            transportJobRepository.save(job);

            createPayoutAllocationsIfMissing(savedTx, job, now);
        } else {
            String reason = isBlank(req.getFailureReason())
                    ? "Simulated payment failure in Demo Payment Mode (No real money charged)."
                    : req.getFailureReason();

            tx.setStatus(STATUS_FAILED);
            tx.setFailureCode("DEMO_SIMULATED_FAILURE");
            tx.setFailureReason(truncate(reason, 500));
            tx.setUpdatedAt(now);
            paymentTransactionRepository.save(tx);

            job.setPaymentStatus(STATUS_FAILED);
            transportJobRepository.save(job);
        }

        return buildSummary(request, currentUser);
    }

    @Transactional
    public VerificationOutcome verifyRazorpayPayment(VerifyPaymentRequest req, User currentUser) {
        if (!"INDUSTRY".equalsIgnoreCase(currentUser.getRole())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "Only industry buyers can verify order payments.");
        }

        if (req == null
                || isBlank(req.getRazorpayOrderId())
                || isBlank(req.getRazorpayPaymentId())
                || isBlank(req.getRazorpaySignature())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "razorpayOrderId, razorpayPaymentId, and razorpaySignature are required.");
        }

        String orderId = req.getRazorpayOrderId().trim();
        String paymentId = req.getRazorpayPaymentId().trim();
        String signature = req.getRazorpaySignature().trim();

        PaymentTransaction tx = paymentTransactionRepository.findByRazorpayOrderId(orderId)
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Payment transaction not found for Razorpay Order ID: " + orderId));

        if (!currentUser.getId().equals(tx.getIndustryId())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "You can only verify payments belonging to your own account.");
        }

        if (PROVIDER_DEMO.equalsIgnoreCase(tx.getPaymentProvider())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "Demo orders cannot be verified through the Razorpay signature endpoint.");
        }

        if (STATUS_PAID.equalsIgnoreCase(tx.getStatus())
                || paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(
                        tx.getPurchaseRequestId(), STATUS_PAID)) {
            throw new PaymentException(HttpStatus.CONFLICT,
                    "Payment has already been verified for this purchase request.");
        }

        Optional<PaymentTransaction> duplicatePaymentId =
                paymentTransactionRepository.findByRazorpayPaymentId(paymentId);
        if (duplicatePaymentId.isPresent() && !duplicatePaymentId.get().getId().equals(tx.getId())) {
            throw new PaymentException(HttpStatus.CONFLICT,
                    "This Razorpay payment ID is already associated with another order.");
        }

        PurchaseRequest request = purchaseRequestRepository.findById(tx.getPurchaseRequestId())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Associated purchase request not found."));

        TransportJob job = transportJobRepository.findById(tx.getTransportJobId())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Associated transport job not found."));

        boolean signatureValid;
        try {
            signatureValid = razorpayGatewayService.verifySignature(orderId, paymentId, signature);
        } catch (IllegalStateException ex) {
            throw new PaymentException(HttpStatus.BAD_GATEWAY, ex.getMessage());
        }

        LocalDateTime now = LocalDateTime.now();

        if (!signatureValid) {
            tx.setStatus(STATUS_FAILED);
            tx.setRazorpayPaymentId(paymentId);
            tx.setFailureCode("SIGNATURE_VERIFICATION_FAILED");
            tx.setFailureReason("Razorpay payment signature verification failed.");
            tx.setUpdatedAt(now);
            paymentTransactionRepository.save(tx);

            job.setPaymentStatus(STATUS_FAILED);
            transportJobRepository.save(job);

            return new VerificationOutcome(
                    false,
                    "Payment signature verification failed. Payment was not approved.",
                    buildSummary(request, currentUser));
        }

        tx.setStatus(STATUS_PAID);
        tx.setRazorpayPaymentId(paymentId);
        tx.setRazorpaySignature(signature);
        tx.setFailureCode(null);
        tx.setFailureReason(null);
        tx.setPaidAt(now);
        tx.setUpdatedAt(now);
        PaymentTransaction savedTx = paymentTransactionRepository.save(tx);

        job.setPaymentStatus(STATUS_PAID);
        transportJobRepository.save(job);

        createPayoutAllocationsIfMissing(savedTx, job, now);

        return new VerificationOutcome(
                true,
                null,
                buildSummary(request, currentUser));
    }

    @Transactional
    public PaymentSummaryResponse recordPaymentFailureOrCancellation(
            PaymentFailureRequest req,
            User currentUser) {

        if (!"INDUSTRY".equalsIgnoreCase(currentUser.getRole())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "Only industry buyers can update payment status.");
        }

        if (req == null || isBlank(req.getRazorpayOrderId())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST,
                    "razorpayOrderId is required.");
        }

        PaymentTransaction tx = paymentTransactionRepository
                .findByRazorpayOrderId(req.getRazorpayOrderId().trim())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Payment transaction not found for Razorpay Order ID."));

        if (!currentUser.getId().equals(tx.getIndustryId())) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "You can only update payment status for your own orders.");
        }

        if (STATUS_PAID.equalsIgnoreCase(tx.getStatus())
                || paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(
                        tx.getPurchaseRequestId(), STATUS_PAID)) {
            throw new PaymentException(HttpStatus.CONFLICT,
                    "Payment has already been completed and verified for this purchase request.");
        }

        if (!isBlank(req.getRazorpayPaymentId())) {
            String paymentId = req.getRazorpayPaymentId().trim();
            Optional<PaymentTransaction> existingWithPid =
                    paymentTransactionRepository.findByRazorpayPaymentId(paymentId);
            if (existingWithPid.isEmpty() || existingWithPid.get().getId().equals(tx.getId())) {
                tx.setRazorpayPaymentId(paymentId);
            }
        }

        String nextStatus = req.isCancelled() ? STATUS_CANCELLED : STATUS_FAILED;
        tx.setStatus(nextStatus);
        tx.setFailureCode(truncate(req.getFailureCode(), 100));
        tx.setFailureReason(truncate(
                isBlank(req.getFailureReason())
                        ? (req.isCancelled()
                                ? "Payment checkout was closed or cancelled by the buyer."
                                : "Payment failed during Razorpay checkout.")
                        : req.getFailureReason(),
                500));
        tx.setUpdatedAt(LocalDateTime.now());
        paymentTransactionRepository.save(tx);

        transportJobRepository.findById(tx.getTransportJobId()).ifPresent(job -> {
            if (!STATUS_PAID.equalsIgnoreCase(job.getPaymentStatus())) {
                job.setPaymentStatus(nextStatus);
                transportJobRepository.save(job);
            }
        });

        PurchaseRequest request = purchaseRequestRepository.findById(tx.getPurchaseRequestId())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND,
                        "Associated purchase request not found."));

        return buildSummary(request, currentUser);
    }

    @Transactional
    public void markPayoutsEligibleForPurchaseRequest(Long purchaseRequestId) {
        List<PayoutAllocation> allocations =
                payoutAllocationRepository.findByPurchaseRequestIdOrderByIdAsc(purchaseRequestId);

        if (allocations.isEmpty()) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        for (PayoutAllocation allocation : allocations) {
            if ((ROLE_FARMER.equalsIgnoreCase(allocation.getRecipientRole())
                    || ROLE_COLLECTOR.equalsIgnoreCase(allocation.getRecipientRole()))
                    && PAYOUT_PENDING.equalsIgnoreCase(allocation.getStatus())) {
                allocation.setStatus(PAYOUT_ELIGIBLE);
                allocation.setEligibleAt(now);
                allocation.setUpdatedAt(now);
                allocation.setNotes("Buyer confirmed delivery. Eligible for settlement tracking.");
            }
        }

        payoutAllocationRepository.saveAll(allocations);
    }

    public List<PayoutAllocationResponse> getFarmerPayouts(Long farmerId, User currentUser) {
        if (!ROLE_FARMER.equalsIgnoreCase(currentUser.getRole())
                || !currentUser.getId().equals(farmerId)) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "You can only view your own payout allocations.");
        }

        return payoutAllocationRepository
                .findByRecipientUserIdAndRecipientRoleOrderByCreatedAtDesc(
                        currentUser.getId(), ROLE_FARMER)
                .stream()
                .map(this::enrichPayoutAllocation)
                .toList();
    }

    public List<PayoutAllocationResponse> getCollectorPayouts(Long collectorId, User currentUser) {
        if (!ROLE_COLLECTOR.equalsIgnoreCase(currentUser.getRole())
                || !currentUser.getId().equals(collectorId)) {
            throw new PaymentException(HttpStatus.FORBIDDEN,
                    "You can only view your own payout allocations.");
        }

        return payoutAllocationRepository
                .findByRecipientUserIdAndRecipientRoleOrderByCreatedAtDesc(
                        currentUser.getId(), ROLE_COLLECTOR)
                .stream()
                .map(this::enrichPayoutAllocation)
                .toList();
    }

    public boolean isPurchaseRequestPaid(Long purchaseRequestId) {
        return purchaseRequestId != null
                && paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(
                        purchaseRequestId, STATUS_PAID);
    }

    private void createPayoutAllocationsIfMissing(
            PaymentTransaction tx,
            TransportJob job,
            LocalDateTime now) {

        String initialStakeholderStatus = "COMPLETED".equalsIgnoreCase(job.getStatus())
                ? PAYOUT_ELIGIBLE
                : PAYOUT_PENDING;
        LocalDateTime eligibleAt = PAYOUT_ELIGIBLE.equals(initialStakeholderStatus) ? now : null;

        if (!payoutAllocationRepository.existsByPaymentTransactionIdAndRecipientRole(tx.getId(), ROLE_FARMER)) {
            PayoutAllocation farmerPayout = new PayoutAllocation();
            farmerPayout.setPaymentTransactionId(tx.getId());
            farmerPayout.setPurchaseRequestId(tx.getPurchaseRequestId());
            farmerPayout.setTransportJobId(tx.getTransportJobId());
            farmerPayout.setRecipientUserId(tx.getFarmerId());
            farmerPayout.setRecipientRole(ROLE_FARMER);
            farmerPayout.setAmountPaise(tx.getResidueAmountPaise());
            farmerPayout.setAmountInr(tx.getResidueAmountInr());
            farmerPayout.setCurrency(tx.getCurrency());
            farmerPayout.setStatus(initialStakeholderStatus);
            farmerPayout.setEligibleAt(eligibleAt);
            farmerPayout.setNotes("Allocated residue proceeds; held pending buyer delivery confirmation.");
            farmerPayout.setCreatedAt(now);
            farmerPayout.setUpdatedAt(now);
            payoutAllocationRepository.save(farmerPayout);
        }

        if (!payoutAllocationRepository.existsByPaymentTransactionIdAndRecipientRole(tx.getId(), ROLE_COLLECTOR)) {
            PayoutAllocation collectorPayout = new PayoutAllocation();
            collectorPayout.setPaymentTransactionId(tx.getId());
            collectorPayout.setPurchaseRequestId(tx.getPurchaseRequestId());
            collectorPayout.setTransportJobId(tx.getTransportJobId());
            collectorPayout.setRecipientUserId(tx.getCollectorId());
            collectorPayout.setRecipientRole(ROLE_COLLECTOR);
            collectorPayout.setAmountPaise(tx.getTransportFeePaise());
            collectorPayout.setAmountInr(tx.getTransportFeeInr());
            collectorPayout.setCurrency(tx.getCurrency());
            collectorPayout.setStatus(initialStakeholderStatus);
            collectorPayout.setEligibleAt(eligibleAt);
            collectorPayout.setNotes("Allocated transportation fee; held pending buyer delivery confirmation.");
            collectorPayout.setCreatedAt(now);
            collectorPayout.setUpdatedAt(now);
            payoutAllocationRepository.save(collectorPayout);
        }

        if (!payoutAllocationRepository.existsByPaymentTransactionIdAndRecipientRole(tx.getId(), ROLE_PLATFORM)) {
            PayoutAllocation platformFee = new PayoutAllocation();
            platformFee.setPaymentTransactionId(tx.getId());
            platformFee.setPurchaseRequestId(tx.getPurchaseRequestId());
            platformFee.setTransportJobId(tx.getTransportJobId());
            platformFee.setRecipientUserId(null);
            platformFee.setRecipientRole(ROLE_PLATFORM);
            platformFee.setAmountPaise(tx.getServiceFeePaise());
            platformFee.setAmountInr(tx.getServiceFeeInr());
            platformFee.setCurrency(tx.getCurrency());
            platformFee.setStatus(PAYOUT_RECORDED);
            platformFee.setNotes("AgriLoop marketplace platform service fee.");
            platformFee.setCreatedAt(now);
            platformFee.setUpdatedAt(now);
            payoutAllocationRepository.save(platformFee);
        }
    }

    private PaymentSummaryResponse buildSummary(PurchaseRequest request, User currentUser) {
        TransportJob job = transportJobRepository.findByPurchaseRequestId(request.getId()).orElse(null);
        ResidueListing listing = residueListingRepository.findById(request.getResidueId()).orElse(null);

        Optional<PaymentTransaction> paidTx = paymentTransactionRepository
                .findTopByPurchaseRequestIdAndStatusOrderByCreatedAtDesc(request.getId(), STATUS_PAID);
        Optional<PaymentTransaction> latestTx = paidTx.isPresent()
                ? paidTx
                : paymentTransactionRepository.findTopByPurchaseRequestIdOrderByCreatedAtDesc(request.getId());

        boolean transportFeeEstablished = job != null
                && job.getCollectorId() != null
                && !"AVAILABLE".equalsIgnoreCase(job.getStatus());

        FeeBreakdown breakdown;
        if (paidTx.isPresent()) {
            PaymentTransaction p = paidTx.get();
            breakdown = new FeeBreakdown(
                    p.getResidueAmountInr(),
                    p.getTransportFeeInr(),
                    p.getServiceFeeInr(),
                    p.getTotalAmountInr(),
                    p.getResidueAmountPaise(),
                    p.getTransportFeePaise(),
                    p.getServiceFeePaise(),
                    p.getTotalAmountPaise());
        } else if (listing != null) {
            breakdown = calculateBreakdown(request, listing, transportFeeEstablished ? job : null);
        } else {
            BigDecimal zero = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            long servicePaise = toPaise(serviceFeeInr);
            breakdown = new FeeBreakdown(
                    zero, zero, serviceFeeInr, serviceFeeInr,
                    0L, 0L, servicePaise, servicePaise);
        }

        boolean paid = paidTx.isPresent();
        String paymentStatus;
        if (paid) {
            paymentStatus = STATUS_PAID;
        } else if (!"ACCEPTED".equalsIgnoreCase(request.getStatus()) || !transportFeeEstablished) {
            paymentStatus = "NOT_READY";
        } else if (latestTx.isPresent()) {
            String txStatus = latestTx.get().getStatus();
            paymentStatus = STATUS_CREATED.equalsIgnoreCase(txStatus) ? "PENDING" : txStatus;
        } else {
            paymentStatus = "PENDING";
        }

        boolean isOwningBuyer = "INDUSTRY".equalsIgnoreCase(currentUser.getRole())
                && currentUser.getId().equals(request.getIndustryId());

        boolean canPay = isOwningBuyer
                && !paid
                && "ACCEPTED".equalsIgnoreCase(request.getStatus())
                && transportFeeEstablished
                && job != null
                && "ASSIGNED".equalsIgnoreCase(job.getStatus());

        List<PayoutAllocationResponse> payouts = paidTx
                .map(tx -> payoutAllocationRepository.findByPaymentTransactionIdOrderByIdAsc(tx.getId())
                        .stream()
                        .map(this::enrichPayoutAllocation)
                        .toList())
                .orElse(List.of());

        PaymentTransaction refTx = latestTx.orElse(null);
        String resolvedProvider = (refTx != null && !isBlank(refTx.getPaymentProvider()))
                ? refTx.getPaymentProvider()
                : paymentProvider;

        return new PaymentSummaryResponse(
                request.getId(),
                job != null ? job.getId() : null,
                request.getStatus(),
                job != null ? job.getStatus() : null,
                job != null ? job.getCollectorId() : null,
                transportFeeEstablished,
                breakdown.residueAmountInr(),
                breakdown.transportFeeInr(),
                breakdown.serviceFeeInr(),
                breakdown.totalAmountInr(),
                breakdown.residueAmountPaise(),
                breakdown.transportFeePaise(),
                breakdown.serviceFeePaise(),
                breakdown.totalAmountPaise(),
                "INR",
                resolvedProvider,
                paymentStatus,
                paid,
                canPay,
                refTx != null ? refTx.getId() : null,
                refTx != null ? refTx.getRazorpayOrderId() : null,
                refTx != null ? refTx.getRazorpayPaymentId() : null,
                refTx != null ? refTx.getFailureCode() : null,
                refTx != null ? refTx.getFailureReason() : null,
                refTx != null ? refTx.getPaidAt() : null,
                refTx != null ? refTx.getUpdatedAt() : null,
                payouts);
    }

    private PayoutAllocationResponse enrichPayoutAllocation(PayoutAllocation allocation) {
        PurchaseRequest request = purchaseRequestRepository
                .findById(allocation.getPurchaseRequestId()).orElse(null);
        ResidueListing listing = request != null
                ? residueListingRepository.findById(request.getResidueId()).orElse(null)
                : null;
        TransportJob job = transportJobRepository
                .findById(allocation.getTransportJobId()).orElse(null);

        return new PayoutAllocationResponse(
                allocation.getId(),
                allocation.getPaymentTransactionId(),
                allocation.getPurchaseRequestId(),
                allocation.getTransportJobId(),
                allocation.getRecipientUserId(),
                allocation.getRecipientRole(),
                allocation.getAmountPaise(),
                allocation.getAmountInr(),
                allocation.getCurrency(),
                allocation.getStatus(),
                allocation.getNotes(),
                allocation.getCreatedAt(),
                allocation.getEligibleAt(),
                listing != null ? listing.getResidueType() : null,
                request != null ? request.getRequestedQuantity() : null,
                listing != null ? listing.getUnit() : null,
                job != null ? job.getPaymentStatus() : null,
                job != null ? job.getStatus() : null,
                job != null ? job.getIndustryConfirmation() : null);
    }

    private FeeBreakdown calculateBreakdown(
            PurchaseRequest request,
            ResidueListing listing,
            TransportJob job) {

        BigDecimal residueAmountInr = BigDecimal.valueOf(request.getRequestedQuantity())
                .multiply(BigDecimal.valueOf(listing.getPricePerUnit()))
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal transportFeeInr;
        if (job == null) {
            transportFeeInr = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        } else if (job.getTransportationFee() != null) {
            transportFeeInr = job.getTransportationFee().setScale(2, RoundingMode.HALF_UP);
        } else {
            transportFeeInr = defaultTransportFeeInr;
        }

        long residuePaise = toPaise(residueAmountInr);
        long transportPaise = toPaise(transportFeeInr);
        long servicePaise = toPaise(serviceFeeInr);
        long totalPaise = residuePaise + transportPaise + servicePaise;

        BigDecimal totalInr = residueAmountInr
                .add(transportFeeInr)
                .add(serviceFeeInr)
                .setScale(2, RoundingMode.HALF_UP);

        return new FeeBreakdown(
                residueAmountInr,
                transportFeeInr,
                serviceFeeInr,
                totalInr,
                residuePaise,
                transportPaise,
                servicePaise,
                totalPaise);
    }

    private void authorizeRequestViewer(
            PurchaseRequest request,
            TransportJob job,
            User currentUser) {
        String role = currentUser.getRole();
        if ("INDUSTRY".equalsIgnoreCase(role)
                && currentUser.getId().equals(request.getIndustryId())) {
            return;
        }
        if ("FARMER".equalsIgnoreCase(role)
                && currentUser.getId().equals(request.getFarmerId())) {
            return;
        }
        if ("COLLECTOR".equalsIgnoreCase(role)
                && job != null
                && currentUser.getId().equals(job.getCollectorId())) {
            return;
        }
        throw new PaymentException(HttpStatus.FORBIDDEN,
                "You are not authorized to access payment details for this order.");
    }

    private static String normalizeProvider(String rawProvider) {
        if (rawProvider == null || rawProvider.isBlank()) {
            return PROVIDER_DEMO;
        }
        String normalized = rawProvider.trim().toUpperCase(Locale.ROOT);
        if (!PROVIDER_DEMO.equals(normalized) && !PROVIDER_RAZORPAY.equals(normalized)) {
            throw new IllegalArgumentException(
                    "Invalid agriloop.payment.provider '" + rawProvider
                            + "'. Supported values are DEMO and RAZORPAY.");
        }
        return normalized;
    }

    private static BigDecimal normalizeCurrency(BigDecimal candidate, BigDecimal fallback) {
        BigDecimal value = candidate != null ? candidate : fallback;
        if (value.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Fee configuration cannot be negative.");
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private static long toPaise(BigDecimal amountInr) {
        return amountInr.setScale(2, RoundingMode.HALF_UP)
                .movePointRight(2)
                .longValueExact();
    }

    private static boolean isBlank(String val) {
        return val == null || val.isBlank();
    }

    private static String truncate(String val, int maxLen) {
        if (val == null) return null;
        String trimmed = val.trim();
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }

    private record FeeBreakdown(
            BigDecimal residueAmountInr,
            BigDecimal transportFeeInr,
            BigDecimal serviceFeeInr,
            BigDecimal totalAmountInr,
            long residueAmountPaise,
            long transportFeePaise,
            long serviceFeePaise,
            long totalAmountPaise) {
    }

    public record VerificationOutcome(
            boolean verified,
            String errorMessage,
            PaymentSummaryResponse summary) {
    }

    public static class PaymentException extends RuntimeException {
        private final HttpStatus status;

        public PaymentException(HttpStatus status, String message) {
            super(message);
            this.status = status;
        }

        public HttpStatus getStatus() {
            return status;
        }
    }
}
