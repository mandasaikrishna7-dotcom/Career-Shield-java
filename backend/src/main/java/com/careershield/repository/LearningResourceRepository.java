package com.careershield.repository;

import com.careershield.entity.LearningResource;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LearningResourceRepository extends JpaRepository<LearningResource, String> {
    List<LearningResource> findBySkillNameInOrderBySequenceOrderAsc(List<String> skillNames);
    boolean existsBySkillNameIgnoreCase(String skillName);
}
