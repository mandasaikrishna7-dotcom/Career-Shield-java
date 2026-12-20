package com.careershield.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(
    name = "job_skills",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_job_skill", columnNames = {"job_id", "skill_name"})
    },
    indexes = {
        @Index(name = "idx_jobskill_name", columnList = "skill_name")
    }
)
public class JobSkill {

    @Id
    @Column(length = 64)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @Column(name = "skill_name", nullable = false, length = 128)
    private String skillName;

    @Enumerated(EnumType.STRING)
    @Column(name = "requirement_type", nullable = false, length = 32)
    private SkillRequirementType requirementType = SkillRequirementType.REQUIRED;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private SkillCategory category = SkillCategory.TECHNICAL;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private PriorityLevel priority = PriorityLevel.HIGH;

    @PrePersist
    protected void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID().toString();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Job getJob() { return job; }
    public void setJob(Job job) { this.job = job; }
    public String getSkillName() { return skillName; }
    public void setSkillName(String skillName) { this.skillName = skillName; }
    public SkillRequirementType getRequirementType() { return requirementType; }
    public void setRequirementType(SkillRequirementType requirementType) { this.requirementType = requirementType; }
    public SkillCategory getCategory() { return category; }
    public void setCategory(SkillCategory category) { this.category = category; }
    public PriorityLevel getPriority() { return priority; }
    public void setPriority(PriorityLevel priority) { this.priority = priority; }
}
