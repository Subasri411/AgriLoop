package com.agriloop;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import com.agriloop.controller.PurchaseRequestController;
import com.agriloop.controller.ResidueListingController;
import com.agriloop.controller.TransportJobController;
import com.agriloop.dto.ResidueListingResponse;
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
class ResidueListingAndOrderValidationTests {

    @Mock
    private ResidueListingRepository residueListingRepository;
    @Mock
    private PurchaseRequestRepository purchaseRequestRepository;
    @Mock
    private TransportJobRepository transportJobRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;
    @Mock
    private PayoutAllocationRepository payoutAllocationRepository;
    @Mock
    private RazorpayGatewayService razorpayGatewayService;
    @Mock
    private CurrentUserService currentUserService;

    private ResidueListingController residueListingController;
    private PurchaseRequestController purchaseRequestController;
    private TransportJobController transportJobController;

    private Map<Long, User> userStore;
    private Map<Long, ResidueListing> listingStore;
    private Map<Long, PurchaseRequest> requestStore;
    private Map<Long, TransportJob> jobStore;
    private long nextListingId;
    private long nextRequestId;
    private long nextJobId;

    private User farmerOne;
    private User farmerFour;
    private User buyer;
    private User collector;

    @BeforeEach
    void setUp() {
        PaymentService paymentService = new PaymentService(
                paymentTransactionRepository,
                payoutAllocationRepository,
                purchaseRequestRepository,
                residueListingRepository,
                transportJobRepository,
                razorpayGatewayService,
                PaymentService.PROVIDER_DEMO,
                new BigDecimal("100.00"),
                new BigDecimal("500.00"));

        residueListingController = new ResidueListingController(
                residueListingRepository,
                userRepository,
                currentUserService);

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

        userStore = new HashMap<>();
        listingStore = new HashMap<>();
        requestStore = new HashMap<>();
        jobStore = new HashMap<>();
        nextListingId = 100L;
        nextRequestId = 200L;
        nextJobId = 300L;

        farmerOne = createUser(1L, "Test Farmer", "farmer1@agriloop.test", "FARMER");
        farmerFour = createUser(4L, "Kevin", "kevin@agriloop.test", "FARMER");
        buyer = createUser(20L, "GreenMill Industry", "industry@agriloop.test", "INDUSTRY");
        collector = createUser(30L, "LogiCollector", "collector@agriloop.test", "COLLECTOR");

        userStore.put(farmerOne.getId(), farmerOne);
        userStore.put(farmerFour.getId(), farmerFour);
        userStore.put(buyer.getId(), buyer);
        userStore.put(collector.getId(), collector);

        lenient().when(userRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(userStore.get(inv.getArgument(0))));
        lenient().when(userRepository.findAllById(any()))
                .thenAnswer(inv -> {
                    Iterable<Long> ids = inv.getArgument(0);
                    Set<Long> idSet = StreamSupport.stream(ids.spliterator(), false)
                            .collect(java.util.stream.Collectors.toSet());
                    return userStore.values().stream()
                            .filter(u -> idSet.contains(u.getId()))
                            .toList();
                });

        lenient().when(residueListingRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(listingStore.get(inv.getArgument(0))));
        lenient().when(residueListingRepository.findAll())
                .thenAnswer(inv -> List.copyOf(listingStore.values()));
        lenient().when(residueListingRepository.findByAvailabilityIgnoreCase("Available"))
                .thenAnswer(inv -> listingStore.values().stream()
                        .filter(l -> "Available".equalsIgnoreCase(l.getAvailability()))
                        .toList());
        lenient().when(residueListingRepository.save(any(ResidueListing.class)))
                .thenAnswer(inv -> {
                    ResidueListing l = inv.getArgument(0);
                    if (l.getId() == null) {
                        ReflectionTestUtils.setField(l, "id", nextListingId++);
                    }
                    listingStore.put(l.getId(), l);
                    return l;
                });

        lenient().when(purchaseRequestRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(requestStore.get(inv.getArgument(0))));
        lenient().when(purchaseRequestRepository.save(any(PurchaseRequest.class)))
                .thenAnswer(inv -> {
                    PurchaseRequest r = inv.getArgument(0);
                    if (r.getId() == null) {
                        ReflectionTestUtils.setField(r, "id", nextRequestId++);
                    }
                    requestStore.put(r.getId(), r);
                    return r;
                });

        lenient().when(transportJobRepository.findById(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(jobStore.get(inv.getArgument(0))));
        lenient().when(transportJobRepository.save(any(TransportJob.class)))
                .thenAnswer(inv -> {
                    TransportJob j = inv.getArgument(0);
                    if (j.getId() == null) {
                        ReflectionTestUtils.setField(j, "id", nextJobId++);
                    }
                    jobStore.put(j.getId(), j);
                    return j;
                });
    }

    @Test
    void createListingValidatesMinOrderQuantityAndBindsAuthenticatedFarmer() {
        when(currentUserService.getCurrentUser()).thenReturn(farmerOne);

        // Spoofed farmerId in body must be overwritten with authenticated farmer's ID
        ResidueListing valid = buildListing(null, 999L, "Rice Straw", 50.0, 5.0, "Tons");
        ResponseEntity<?> created = residueListingController.addResidue(valid);
        assertEquals(HttpStatus.CREATED, created.getStatusCode());
        ResidueListingResponse dto = assertInstanceOf(ResidueListingResponse.class, created.getBody());
        assertEquals(farmerOne.getId(), dto.farmerId());
        assertEquals("Test Farmer", dto.farmerName());
        assertEquals(5.0, dto.minOrderQuantity(), 1e-6);
        assertEquals(5.0, dto.effectiveMinOrderQuantity(), 1e-6);
        assertEquals("Tons", dto.unit());

        // Min order quantity <= 0 must be rejected
        ResidueListing zeroMin = buildListing(null, null, "Wheat Straw", 20.0, 0.0, "Kg");
        ResponseEntity<?> zeroResp = residueListingController.addResidue(zeroMin);
        assertEquals(HttpStatus.BAD_REQUEST, zeroResp.getStatusCode());

        // Min order quantity > listing quantity must be rejected
        ResidueListing exceedingMin = buildListing(null, null, "Wheat Straw", 10.0, 12.0, "Kg");
        ResponseEntity<?> exceedingResp = residueListingController.addResidue(exceedingMin);
        assertEquals(HttpStatus.BAD_REQUEST, exceedingResp.getStatusCode());

        // Non-farmer cannot create listing
        when(currentUserService.getCurrentUser()).thenReturn(buyer);
        ResponseEntity<?> nonFarmerResp = residueListingController.addResidue(
                buildListing(null, null, "Corn Stover", 10.0, 2.0, "Tons"));
        assertEquals(HttpStatus.FORBIDDEN, nonFarmerResp.getStatusCode());
    }

    @Test
    void buyerRequestsEnforceMinAndMaxBoundsInListingUnit() {
        ResidueListing kgListing = buildListing(101L, farmerFour.getId(), "Rice Husk", 500.0, 50.0, "Kg");
        listingStore.put(101L, kgListing);

        when(currentUserService.getCurrentUser()).thenReturn(buyer);

        // Below minimum (40 Kg < 50 Kg) -> rejected
        PurchaseRequest belowMin = new PurchaseRequest();
        belowMin.setResidueId(101L);
        belowMin.setRequestedQuantity(40.0);
        ResponseEntity<?> belowResp = purchaseRequestController.createRequest(belowMin);
        assertEquals(HttpStatus.BAD_REQUEST, belowResp.getStatusCode());
        assertTrue(String.valueOf(belowResp.getBody()).contains("50 Kg"));

        // Above available quantity (550 Kg > 500 Kg) -> rejected
        PurchaseRequest aboveMax = new PurchaseRequest();
        aboveMax.setResidueId(101L);
        aboveMax.setRequestedQuantity(550.0);
        ResponseEntity<?> aboveResp = purchaseRequestController.createRequest(aboveMax);
        assertEquals(HttpStatus.BAD_REQUEST, aboveResp.getStatusCode());

        // Valid request (125 Kg within [50, 500]) -> succeeds
        PurchaseRequest validReq = new PurchaseRequest();
        validReq.setResidueId(101L);
        validReq.setRequestedQuantity(125.0);
        ResponseEntity<?> okResp = purchaseRequestController.createRequest(validReq);
        assertEquals(HttpStatus.CREATED, okResp.getStatusCode());

        // Also enforce min & max during farmer acceptance
        PurchaseRequest tamperedLow = new PurchaseRequest();
        ReflectionTestUtils.setField(tamperedLow, "id", 250L);
        tamperedLow.setResidueId(101L);
        tamperedLow.setFarmerId(farmerFour.getId());
        tamperedLow.setIndustryId(buyer.getId());
        tamperedLow.setRequestedQuantity(25.0);
        tamperedLow.setStatus("PENDING");
        requestStore.put(250L, tamperedLow);

        when(currentUserService.getCurrentUser()).thenReturn(farmerFour);
        ResponseEntity<?> acceptLowResp = purchaseRequestController.acceptRequest(250L);
        assertEquals(HttpStatus.BAD_REQUEST, acceptLowResp.getStatusCode());
    }

    @Test
    void legacyListingsWithNullMinOrderQuantityUseSafeDefaultOf0_01() {
        ResidueListing legacyListing = buildListing(102L, farmerOne.getId(), "Wheat Straw", 12.0, null, "Tons");
        listingStore.put(102L, legacyListing);

        assertEquals(0.01, legacyListing.resolveEffectiveMinOrderQuantity(), 1e-6);

        when(currentUserService.getCurrentUser()).thenReturn(buyer);

        // Below 0.01 -> rejected
        PurchaseRequest tooSmall = new PurchaseRequest();
        tooSmall.setResidueId(102L);
        tooSmall.setRequestedQuantity(0.005);
        ResponseEntity<?> tooSmallResp = purchaseRequestController.createRequest(tooSmall);
        assertEquals(HttpStatus.BAD_REQUEST, tooSmallResp.getStatusCode());

        // Exactly 0.01 -> succeeds
        PurchaseRequest exactDefaultMin = new PurchaseRequest();
        exactDefaultMin.setResidueId(102L);
        exactDefaultMin.setRequestedQuantity(0.01);
        ResponseEntity<?> okResp = purchaseRequestController.createRequest(exactDefaultMin);
        assertEquals(HttpStatus.CREATED, okResp.getStatusCode());
    }

    @Test
    void partialDeliveryRemainingBelowConfiguredMinCanStillBePurchasedAsFinalOrder() {
        ResidueListing listing = buildListing(103L, farmerOne.getId(), "Sugarcane Bagasse", 10.0, 4.0, "Tons");
        listingStore.put(103L, listing);

        // 1. First buyer purchases 7.5 Tons (leaving 2.5 Tons < 4.0 Tons min)
        when(currentUserService.getCurrentUser()).thenReturn(buyer);
        PurchaseRequest firstReq = new PurchaseRequest();
        firstReq.setResidueId(103L);
        firstReq.setRequestedQuantity(7.5);
        ResponseEntity<?> firstCreated = purchaseRequestController.createRequest(firstReq);
        assertEquals(HttpStatus.CREATED, firstCreated.getStatusCode());
        Long firstReqId = ((PurchaseRequest) firstCreated.getBody()).getId();

        when(currentUserService.getCurrentUser()).thenReturn(farmerOne);
        assertEquals(HttpStatus.OK, purchaseRequestController.acceptRequest(firstReqId).getStatusCode());
        TransportJob firstJob = jobStore.values().iterator().next();

        when(currentUserService.getCurrentUser()).thenReturn(collector);
        transportJobController.acceptJob(firstJob.getId(), collector.getId(), null);
        firstJob.setPaymentStatus("PAID");
        when(paymentTransactionRepository.existsByPurchaseRequestIdAndStatus(firstReqId, "PAID")).thenReturn(true);
        transportJobController.confirmPickup(firstJob.getId(), collector.getId());
        transportJobController.confirmDelivery(firstJob.getId(), collector.getId());

        when(currentUserService.getCurrentUser()).thenReturn(buyer);
        when(payoutAllocationRepository.findByPurchaseRequestIdOrderByIdAsc(firstReqId)).thenReturn(List.of());
        assertEquals(
                HttpStatus.OK,
                transportJobController.confirmIndustryDelivery(firstJob.getId(), buyer.getId()).getStatusCode());

        assertEquals(2.5, listing.getQuantity(), 1e-6);
        assertEquals("Available", listing.getAvailability());
        assertEquals(2.5, listing.resolveEffectiveMinOrderQuantity(), 1e-6);

        // 2. Partial order of 1.0 Ton (< remaining 2.5 Tons) is rejected
        PurchaseRequest partialRemainderReq = new PurchaseRequest();
        partialRemainderReq.setResidueId(103L);
        partialRemainderReq.setRequestedQuantity(1.0);
        assertEquals(
                HttpStatus.BAD_REQUEST,
                purchaseRequestController.createRequest(partialRemainderReq).getStatusCode());

        // 3. Final order for exact remaining 2.5 Tons succeeds on create and accept
        PurchaseRequest finalOrderReq = new PurchaseRequest();
        finalOrderReq.setResidueId(103L);
        finalOrderReq.setRequestedQuantity(2.5);
        ResponseEntity<?> finalCreated = purchaseRequestController.createRequest(finalOrderReq);
        assertEquals(HttpStatus.CREATED, finalCreated.getStatusCode());
        Long finalReqId = ((PurchaseRequest) finalCreated.getBody()).getId();

        when(currentUserService.getCurrentUser()).thenReturn(farmerOne);
        assertEquals(HttpStatus.OK, purchaseRequestController.acceptRequest(finalReqId).getStatusCode());
    }

    @Test
    void multipleFarmersResolveCorrectNamesWithoutExposingSensitiveFields() {
        listingStore.put(104L, buildListing(104L, farmerOne.getId(), "Rice Straw", 30.0, 2.0, "Tons"));
        listingStore.put(105L, buildListing(105L, farmerFour.getId(), "Coconut Residue", 500.0, 50.0, "Kg"));

        List<ResidueListingResponse> responses = residueListingController.getAvailableResidues();
        assertEquals(2, responses.size());

        ResidueListingResponse fromFarmerOne = responses.stream()
                .filter(r -> Long.valueOf(104L).equals(r.id())).findFirst().orElseThrow();
        ResidueListingResponse fromFarmerFour = responses.stream()
                .filter(r -> Long.valueOf(105L).equals(r.id())).findFirst().orElseThrow();

        assertEquals(1L, fromFarmerOne.farmerId());
        assertEquals("Test Farmer", fromFarmerOne.farmerName());

        assertEquals(4L, fromFarmerFour.farmerId());
        assertEquals("Kevin", fromFarmerFour.farmerName());

        // Record DTO must not carry password, email, or phone fields
        var componentNames = java.util.Arrays.stream(ResidueListingResponse.class.getRecordComponents())
                .map(java.lang.reflect.RecordComponent::getName)
                .collect(java.util.stream.Collectors.toSet());
        assertFalse(componentNames.contains("password"));
        assertFalse(componentNames.contains("email"));
        assertFalse(componentNames.contains("phone"));
    }

    @Test
    void farmerOwnershipAndAuthenticationChecksBlockCrossFarmerAndUnauthenticatedAccess() {
        ResidueListing farmerOneListing = buildListing(106L, farmerOne.getId(), "Rice Straw", 40.0, 5.0, "Tons");
        listingStore.put(106L, farmerOneListing);

        // 1. Unauthenticated / missing user in CurrentUserService throws 401 UNAUTHORIZED
        SecurityContextHolder.clearContext();
        CurrentUserService realCurrentUserService = new CurrentUserService(userRepository);
        ResponseStatusException unauthEx = assertThrows(
                ResponseStatusException.class,
                realCurrentUserService::getCurrentUser);
        assertEquals(HttpStatus.UNAUTHORIZED, unauthEx.getStatusCode());

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("missing@agriloop.test", null, List.of()));
        when(userRepository.findByEmail("missing@agriloop.test")).thenReturn(Optional.empty());
        ResponseStatusException missingUserEx = assertThrows(
                ResponseStatusException.class,
                realCurrentUserService::getCurrentUser);
        assertEquals(HttpStatus.UNAUTHORIZED, missingUserEx.getStatusCode());
        SecurityContextHolder.clearContext();

        // 2. Farmer 4 cannot view Farmer 1's listings or requests, nor delete Farmer 1's listing
        when(currentUserService.getCurrentUser()).thenReturn(farmerFour);
        assertEquals(
                HttpStatus.FORBIDDEN,
                residueListingController.getFarmerResidues(farmerOne.getId()).getStatusCode());
        assertEquals(
                HttpStatus.FORBIDDEN,
                residueListingController.deleteResidue(106L).getStatusCode());
        assertEquals(
                HttpStatus.FORBIDDEN,
                purchaseRequestController.getFarmerRequests(farmerOne.getId()).getStatusCode());
        verify(residueListingRepository, never()).delete(any());

        // 3. Farmer 4 cannot accept or reject Farmer 1's request (or request whose listing belongs to Farmer 1)
        PurchaseRequest req = new PurchaseRequest();
        ReflectionTestUtils.setField(req, "id", 260L);
        req.setResidueId(106L);
        req.setFarmerId(farmerOne.getId());
        req.setIndustryId(buyer.getId());
        req.setRequestedQuantity(10.0);
        req.setStatus("PENDING");
        requestStore.put(260L, req);

        assertEquals(HttpStatus.FORBIDDEN, purchaseRequestController.acceptRequest(260L).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, purchaseRequestController.rejectRequest(260L).getStatusCode());

        // Even if request.farmerId were out of sync with residue.farmerId, accept/reject must block mismatch
        PurchaseRequest desyncedReq = new PurchaseRequest();
        ReflectionTestUtils.setField(desyncedReq, "id", 261L);
        desyncedReq.setResidueId(106L);
        desyncedReq.setFarmerId(farmerFour.getId());
        desyncedReq.setIndustryId(buyer.getId());
        desyncedReq.setRequestedQuantity(10.0);
        desyncedReq.setStatus("PENDING");
        requestStore.put(261L, desyncedReq);

        assertEquals(HttpStatus.FORBIDDEN, purchaseRequestController.acceptRequest(261L).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, purchaseRequestController.rejectRequest(261L).getStatusCode());

        // 4. Persisted user without FARMER role cannot add listings even if session claims FARMER
        User demotedUser = createUser(99L, "Demoted User", "demoted@agriloop.test", "INDUSTRY");
        userStore.put(99L, demotedUser);
        User staleSessionFarmer = createUser(99L, "Demoted User", "demoted@agriloop.test", "FARMER");
        when(currentUserService.getCurrentUser()).thenReturn(staleSessionFarmer);
        assertEquals(
                HttpStatus.FORBIDDEN,
                residueListingController.addResidue(
                        buildListing(null, null, "Wheat Straw", 10.0, 2.0, "Tons")).getStatusCode());

        // 5. Buyer cannot create a request against a listing whose farmerId is not a valid FARMER user
        ResidueListing orphanedListing = buildListing(107L, buyer.getId(), "Corn Stover", 15.0, 2.0, "Tons");
        listingStore.put(107L, orphanedListing);
        when(currentUserService.getCurrentUser()).thenReturn(buyer);
        PurchaseRequest invalidOwnerReq = new PurchaseRequest();
        invalidOwnerReq.setResidueId(107L);
        invalidOwnerReq.setRequestedQuantity(5.0);
        assertEquals(
                HttpStatus.BAD_REQUEST,
                purchaseRequestController.createRequest(invalidOwnerReq).getStatusCode());
    }

    private static ResidueListing buildListing(
            Long id,
            Long farmerId,
            String type,
            double quantity,
            Double minOrderQuantity,
            String unit) {
        ResidueListing l = new ResidueListing();
        if (id != null) {
            ReflectionTestUtils.setField(l, "id", id);
        }
        l.setFarmerId(farmerId);
        l.setResidueType(type);
        l.setQuantity(quantity);
        l.setMinOrderQuantity(minOrderQuantity);
        l.setUnit(unit);
        l.setPricePerUnit(1200.0);
        l.setLocation("Karnal");
        l.setAvailability("Available");
        return l;
    }

    private static User createUser(Long id, String name, String email, String role) {
        User u = new User();
        ReflectionTestUtils.setField(u, "id", id);
        u.setName(name);
        u.setEmail(email);
        u.setPassword("hashed_secret_never_exposed");
        u.setPhone("9999999999");
        u.setRole(role);
        return u;
    }
}
