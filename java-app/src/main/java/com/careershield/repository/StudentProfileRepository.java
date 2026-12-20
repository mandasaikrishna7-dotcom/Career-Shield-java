package com.careershield.repository;

import com.careershield.entity.StudentProfile;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentProfileRepository extends JpaRepository<StudentProfile, String> {
    @EntityGraph(attributePaths = {"user"})
    Optional<StudentProfile> findByUserId(String userId);
}
