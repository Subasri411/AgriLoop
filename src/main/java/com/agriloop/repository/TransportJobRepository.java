package com.agriloop.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import com.agriloop.model.TransportJob;

public interface TransportJobRepository
        extends JpaRepository<TransportJob, Long> {

    List<TransportJob> findByStatus(String status);

    List<TransportJob> findByCollectorId(Long collectorId);

    List<TransportJob> findByPurchaseRequestIdIn(List<Long> purchaseRequestIds);

    Optional<TransportJob> findByPurchaseRequestId(Long purchaseRequestId);
}
