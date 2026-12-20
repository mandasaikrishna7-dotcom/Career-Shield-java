package com.careershield.repository;

import com.careershield.entity.ResumeFile;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ResumeFileRepository extends JpaRepository<ResumeFile, String> {
    Optional<ResumeFile> findByResumeId(String resumeId);

    boolean existsByResumeId(String resumeId);

    @Query("select rf.resume.id from ResumeFile rf where rf.resume.id in :resumeIds")
    List<String> findResumeIdsWithStoredFile(@Param("resumeIds") Collection<String> resumeIds);
}
