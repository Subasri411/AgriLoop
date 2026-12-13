package com.agriloop.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.agriloop.model.ResidueListing;

public interface ResidueListingRepository
        extends JpaRepository<ResidueListing, Long> {

    List<ResidueListing> findByFarmerId(Long farmerId);

    List<ResidueListing> findByAvailabilityIgnoreCase(String availability);

    List<ResidueListing> findByResidueTypeContainingIgnoreCase(String type);

    List<ResidueListing> findByLocationContainingIgnoreCase(String location);
}