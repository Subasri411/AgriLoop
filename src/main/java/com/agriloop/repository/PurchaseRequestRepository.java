
package com.agriloop.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import com.agriloop.model.PurchaseRequest;

public interface PurchaseRequestRepository
        extends JpaRepository<PurchaseRequest, Long> {

    List<PurchaseRequest> findByFarmerId(Long farmerId);

    List<PurchaseRequest> findByIndustryId(Long industryId);

    List<PurchaseRequest> findByStatus(String status);
}
