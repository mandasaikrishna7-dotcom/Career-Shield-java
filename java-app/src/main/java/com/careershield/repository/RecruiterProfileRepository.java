package com.careershield.repository;

import com.careershield.entity.RecruiterProfile;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecruiterProfileRepository extends JpaRepository<RecruiterProfile, String> {
    @EntityGraph(attributePaths = {"company", "user"})
    Optional<RecruiterProfile> findByUserId(String userId);
}
