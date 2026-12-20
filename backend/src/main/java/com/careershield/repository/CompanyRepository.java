package com.careershield.repository;

import com.careershield.entity.Company;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyRepository extends JpaRepository<Company, String> {
    Optional<Company> findByNameIgnoreCase(String name);
    List<Company> findAllByOrderByCreatedAtDesc();
}
