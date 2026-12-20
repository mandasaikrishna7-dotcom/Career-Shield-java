package com.careershield.repository;

import com.careershield.entity.Job;
import com.careershield.entity.JobStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JobRepository extends JpaRepository<Job, String> {
    @EntityGraph(attributePaths = {"company", "skills"})
    List<Job> findByStatusOrderByCreatedAtDesc(JobStatus status);

    @EntityGraph(attributePaths = {"company", "skills"})
    List<Job> findByRecruiterIdOrderByCreatedAtDesc(String recruiterId);

    @EntityGraph(attributePaths = {"company", "skills", "recruiter", "recruiter.user"})
    List<Job> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"company", "skills", "recruiter"})
    Optional<Job> findWithDetailsById(String id);

    Optional<Job> findFirstByTitleAndCompanyId(String title, String companyId);

    long countByStatus(JobStatus status);
}
