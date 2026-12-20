package com.careershield.repository;

import com.careershield.entity.SavedJob;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedJobRepository extends JpaRepository<SavedJob, String> {
    @EntityGraph(attributePaths = {"job", "job.company", "job.skills"})
    List<SavedJob> findByStudentIdOrderBySavedAtDesc(String studentId);

    Optional<SavedJob> findByJobIdAndStudentId(String jobId, String studentId);

    void deleteByJobIdAndStudentId(String jobId, String studentId);

    long countByStudentId(String studentId);
}
