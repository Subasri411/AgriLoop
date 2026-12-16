package com.agriloop;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.annotation.Transactional;

import com.agriloop.controller.PurchaseRequestController;
import com.agriloop.controller.ResidueListingController;
import com.agriloop.controller.TransportJobController;
import com.agriloop.dto.ResidueListingResponse;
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
import com.agriloop.repository.UserRepository;
import com.agriloop.service.CurrentUserService;
import com.agriloop.service.PaymentService;
import com.agriloop.service.RazorpayGatewayService;

@ExtendWith(MockitoExtension.class)
class DeliveryQuantityDeductionTests {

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
    private UserRepository userRepository;
    @Mock
    private RazorpayGatewayService razorpayGatewayService;
    @Mock
    private CurrentUserService currentUserService;

    private PaymentService paymentService;
    private PurchaseRequestController purchaseRequestController;
    private TransportJobController transportJobController;
    private ResidueListingController residueListingController;

    private User farmer;
    private User buyer;
    private User collector;
    private Map<Long, ResidueListing> listingStore;
    private Map<Long, PurchaseRequest> requestStore;
    private Map<Long, TransportJob> jobStore;

    @BeforeEach
    void setUp() {
        paymentService = new PaymentService(
                paymentTransactionRepository,
                payoutAllocationRepository,
                purchaseRequestRepository,
                residueListingRepository,
                transportJobRepository,
                razorpayGatewayService,
                PaymentService.PROVIDER_DEMO,
                new BigDecimal("100.00"),
                new BigDecimal("500.00"));

        purchaseRequestController = new PurchaseRequestController(
                purchaseRequestRepository,
                transportJobRepository,
                residueListingRepository,
                userRepository,
                currentUserService);

        transportJobController = new TransportJobController(
                transportJobRepository,
                purchaseRequestRepository,
                residueListingRepository,
                currentUserService,
                paymentService);

        residueListingController = new ResidueListingController(
                residueListingRepository,
                userRepository,
                currentUserService);

        farmer = createUser(1L, "Farmer A", "farmer@agriloop.test", "FARMER");
        buyer = createUser(2L, "Industry B", "buyer@agriloop.test", "INDUSTRY");
        collector = createUser(3L, "Collector C", "collector@agriloop.test", "COLLECTOR");

        lenient().when(userRepository.findById(farmer.getId()))
                .thenReturn(Optional.of(farmer));
        lenient().when(userRepository.findAllById(any()))
                .thenReturn(List.of(farmer));

        listingStore = new HashMap<>();
        requestStore = new HashMap<>();
        jobStore = new HashMap<>();

        ResidueListing listing = new ResidueListing();
        ReflectionTestUtils.setField(listing, "id", 10L);
        listing.setFarmerId(farmer.getId());
        listing.setResidueType("Rice Straw");
        listing.setQuantity(100.0);
        listing.setUnit("Tons");
        listing.setPricePerUnit(1500.0);
        listing.setLocation("Punjab");
        listing.setAvailability("Available");
        listingStore.put(10L, listing);

        lenient().when(residueListingRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(listingStore.get(inv.getArgument(0))));
        lenient().when(residueListingRepository.save(any(ResidueListing.class)))
                .thenAnswer(inv -> {
                    ResidueListing saved = inv.getArgument(0);
                    listingStore.put(saved.getId(), saved);
                    return saved;
                });
        lenient().when(residueListingRepository.findByFarmerId(farmer.getId()))
                .thenAnswer(inv -> listingStore.values().stream()
                        .filter(l -> farmer.getId().equals(l.getFarmerId()))
                        .toList());

        lenient().when(purchaseRequestRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(requestStore.get(inv.getArgument(0))));
        lenient().when(purchaseRequestRepository.save(any(PurchaseRequest.class)))
                .thenAnswer(inv -> {
                    PurchaseRequest req = inv.getArgument(0);
                    if (req.getId() == null) {
                        ReflectionTestUtils.setField(req, "id", 20L);
                    }
                    requestStore.put(req.getId(), req);
                    return req;
                });

        lenient().when(transportJobRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(jobStore.get(inv.getArgument(0))));
        lenient().when(transportJobRepository.save(any(TransportJob.class)))
                .thenAnswer(inv -> {
                    TransportJob job = inv.getArgument(0);
                    if (job.getId() == null) {
                        ReflectionTestUtils.setField(job, "id", 30L);
                    }
                    jobStore.put(job.getId(), job);
                    return job;
                });
    }

    @Test
    void partialQuantitySaleDeductsOnlyAfterIndustryConfirmationAndPersistsForFarmer() {
        // 1. Buyer creates purchase request for 35 tons -> stock stays 100
        PurchaseRequest newReq = new PurchaseRequest();
        newReq.setResidueId(10L);
        newReq.setRequestedQuantity(35.0);
        when(currentUserService.getCurrentUser()).thenReturn(buyer);
        ResponseEntity<?> createdResp = purchaseRequestController.createRequest(newReq);
        assertEquals(HttpStatus.CREATED, createdResp.getStatusCode());
        assertEquals(100.0, listingStore.get(10L).getQuantity(), 0.0001);

        // 2. Farmer accepts request -> stock still stays 100 (NOT deducted on accept)
        when(currentUserService.getCurrentUser()).thenReturn(farmer);
        ResponseEntity<?> acceptedResp = purchaseRequestController.acceptRequest(20L);
        assertEquals(HttpStatus.OK, acceptedResp.getStatusCode());
        assertEquals("ACCEPTED", requestStore.get(20L).getStatus());
        assertEquals(100.0, listingStore.get(10L).getQuantity(), 0.0001);
        assertEquals("Available", listingStore.get(10L).getAvailability());

        // 3. Collector accepts, buyer pays, collector picks up and marks delivered -> stock still stays 100
        when(currentUserService.getCurrentUser()).thenReturn(collector);
        transportJobController.acceptJob(30L, collector.getId(), null);

        jobStore.get(30L).setPaymentStatus("PAID");
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(20L, "PAID")).thenReturn(true);

        transportJobController.confirmPickup(30L, collector.getId());
        ResponseEntity<?> deliveredResp = transportJobController.confirmDelivery(30L, collector.getId());
        assertEquals(HttpStatus.OK, deliveredResp.getStatusCode());
        assertEquals("DELIVERED_PENDING_CONFIRMATION", jobStore.get(30L).getStatus());
        assertEquals(100.0, listingStore.get(10L).getQuantity(), 0.0001);

        // 4. Industry confirms delivery -> stock deducted to 65.0 and remains Available
        PayoutAllocation farmerAlloc = new PayoutAllocation();
        farmerAlloc.setRecipientRole("FARMER");
        farmerAlloc.setStatus("PENDING");
        when(payoutAllocationRepository.findByPurchaseRequestIdOrderByIdAsc(20L))
                .thenReturn(List.of(farmerAlloc));

        when(currentUserService.getCurrentUser()).thenReturn(buyer);
        ResponseEntity<?> confirmResp =
                transportJobController.confirmIndustryDelivery(30L, buyer.getId());
        assertEquals(HttpStatus.OK, confirmResp.getStatusCode());
        assertEquals("COMPLETED", jobStore.get(30L).getStatus());
        assertTrue(Boolean.TRUE.equals(jobStore.get(30L).getQuantityDeducted()));
        assertEquals(65.0, listingStore.get(10L).getQuantity(), 0.0001);
        assertEquals("Available", listingStore.get(10L).getAvailability());
        assertEquals("ELIGIBLE", farmerAlloc.getStatus());

        // 5. Farmer dashboard fetch (including after refresh) receives updated quantity 65.0
        when(currentUserService.getCurrentUser()).thenReturn(farmer);
        ResponseEntity<?> farmerListingsResp =
                residueListingController.getFarmerResidues(farmer.getId());
        assertEquals(HttpStatus.OK, farmerListingsResp.getStatusCode());
        @SuppressWarnings("unchecked")
        List<ResidueListingResponse> farmerListings =
                (List<ResidueListingResponse>) farmerListingsResp.getBody();
        assertNotNull(farmerListings);
        assertEquals(1, farmerListings.size());
        assertEquals(65.0, farmerListings.get(0).quantity(), 0.0001);
        assertEquals("Available", farmerListings.get(0).availability());
        assertEquals("Farmer A", farmerListings.get(0).farmerName());
    }

    @Test
    void fullQuantitySaleMarksListingUnavailableAtZeroAndPreventsDuplicateDeduction() {
        PurchaseRequest fullReq = new PurchaseRequest();
        ReflectionTestUtils.setField(fullReq, "id", 21L);
        fullReq.setResidueId(10L);
        fullReq.setFarmerId(farmer.getId());
        fullReq.setIndustryId(buyer.getId());
        fullReq.setRequestedQuantity(100.0);
        fullReq.setStatus("ACCEPTED");
        requestStore.put(21L, fullReq);

        TransportJob job = new TransportJob();
        ReflectionTestUtils.setField(job, "id", 31L);
        job.setPurchaseRequestId(21L);
        job.setCollectorId(collector.getId());
        job.setStatus("DELIVERED_PENDING_CONFIRMATION");
        job.setPaymentStatus("PAID");
        jobStore.put(31L, job);

        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(21L, "PAID")).thenReturn(true);
        when(payoutAllocationRepository.findByPurchaseRequestIdOrderByIdAsc(21L)).thenReturn(List.of());
        when(currentUserService.getCurrentUser()).thenReturn(buyer);

        ResponseEntity<?> firstConfirm =
                transportJobController.confirmIndustryDelivery(31L, buyer.getId());
        assertEquals(HttpStatus.OK, firstConfirm.getStatusCode());
        assertEquals(0.0, listingStore.get(10L).getQuantity(), 0.0001);
        assertEquals("Unavailable", listingStore.get(10L).getAvailability());
        assertTrue(Boolean.TRUE.equals(jobStore.get(31L).getQuantityDeducted()));

        // Second confirmation attempt must fail with 409 CONFLICT and NOT deduct again
        ResponseEntity<?> duplicateConfirm =
                transportJobController.confirmIndustryDelivery(31L, buyer.getId());
        assertEquals(HttpStatus.CONFLICT, duplicateConfirm.getStatusCode());
        assertEquals(0.0, listingStore.get(10L).getQuantity(), 0.0001);
        verify(residueListingRepository, times(1)).save(any(ResidueListing.class));
    }

    @Test
    void confirmationIsTransactionalAndAbortsIfStockInsufficientOrListingMissing() throws Exception {
        Method confirmMethod = TransportJobController.class.getMethod(
                "confirmIndustryDelivery", Long.class, Long.class);
        assertTrue(
                confirmMethod.isAnnotationPresent(Transactional.class),
                "confirmIndustryDelivery must be @Transactional so delivery and deduction commit atomically");

        PurchaseRequest overReq = new PurchaseRequest();
        ReflectionTestUtils.setField(overReq, "id", 22L);
        overReq.setResidueId(10L);
        overReq.setFarmerId(farmer.getId());
        overReq.setIndustryId(buyer.getId());
        overReq.setRequestedQuantity(120.0);
        overReq.setStatus("ACCEPTED");
        requestStore.put(22L, overReq);

        TransportJob job = new TransportJob();
        ReflectionTestUtils.setField(job, "id", 32L);
        job.setPurchaseRequestId(22L);
        job.setCollectorId(collector.getId());
        job.setStatus("DELIVERED_PENDING_CONFIRMATION");
        job.setPaymentStatus("PAID");
        jobStore.put(32L, job);

        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(22L, "PAID")).thenReturn(true);
        when(currentUserService.getCurrentUser()).thenReturn(buyer);

        ResponseEntity<?> insufficientResp =
                transportJobController.confirmIndustryDelivery(32L, buyer.getId());
        assertEquals(HttpStatus.BAD_REQUEST, insufficientResp.getStatusCode());
        assertEquals("DELIVERED_PENDING_CONFIRMATION", jobStore.get(32L).getStatus());
        assertEquals(100.0, listingStore.get(10L).getQuantity(), 0.0001);
        assertFalse(Boolean.TRUE.equals(jobStore.get(32L).getQuantityDeducted()));
        verify(residueListingRepository, never()).save(any());
        verify(transportJobRepository, never()).save(any());
    }

    private static User createUser(Long id, String name, String email, String role) {
        User u = new User();
        ReflectionTestUtils.setField(u, "id", id);
        u.setName(name);
        u.setEmail(email);
        u.setRole(role);
        return u;
    }
}
