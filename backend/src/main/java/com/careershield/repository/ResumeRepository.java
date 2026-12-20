package com.careershield.repository;

import com.careershield.entity.Resume;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResumeRepository extends JpaRepository<Resume, String> {
    @EntityGraph(attributePaths = {"extractedSkills"})
    List<Resume> findByStudentProfileIdOrderByCreatedAtDesc(String studentProfileId);

    @EntityGraph(attributePaths = {"extractedSkills", "studentProfile"})
    Optional<Resume> findWithDetailsById(String id);

    long countByStudentProfileId(String studentProfileId);
}
