package com.careershield.repository;

import com.careershield.entity.Application;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationRepository extends JpaRepository<Application, String> {
    @EntityGraph(attributePaths = {"job", "job.company"})
    List<Application> findByStudentIdOrderByAppliedAtDesc(String studentId);

    @EntityGraph(attributePaths = {"job", "job.company", "student", "student.user"})
    List<Application> findByJobRecruiterIdOrderByMatchScoreDescAppliedAtDesc(String recruiterId);

    @EntityGraph(attributePaths = {"job", "job.company", "student", "student.user"})
    List<Application> findByJobIdAndJobRecruiterIdOrderByMatchScoreDescAppliedAtDesc(String jobId, String recruiterId);

    @EntityGraph(attributePaths = {"job", "job.company", "student", "student.user"})
    List<Application> findTop10ByOrderByAppliedAtDesc();

    @EntityGraph(attributePaths = {"job", "job.company", "job.recruiter", "student", "student.user"})
    Optional<Application> findWithDetailsById(String id);

    Optional<Application> findByJobIdAndStudentId(String jobId, String studentId);

    long countByJobId(String jobId);

    long countByStudentId(String studentId);
}
