package com.careershield.entity;

import com.careershield.entity.converter.StringListJsonConverter;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "learning_resources", indexes = {
    @Index(name = "idx_resources_skill", columnList = "skill_name")
})
public class LearningResource {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "skill_name", nullable = false, length = 128)
    private String skillName;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(nullable = false, length = 255)
    private String provider;

    @Column(nullable = false, length = 512)
    private String url;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ResourceDifficulty difficulty = ResourceDifficulty.BEGINNER;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private PriorityLevel importance = PriorityLevel.HIGH;

    @Convert(converter = StringListJsonConverter.class)
    @Column(name = "topics_json", nullable = false, columnDefinition = "TEXT")
    private List<String> topics = new ArrayList<>();

    @Column(name = "estimated_hours", nullable = false)
    private int estimatedHours = 6;

    @Column(name = "sequence_order", nullable = false)
    private int sequenceOrder = 1;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID().toString();
        }
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getSkillName() { return skillName; }
    public void setSkillName(String skillName) { this.skillName = skillName; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public ResourceDifficulty getDifficulty() { return difficulty; }
    public void setDifficulty(ResourceDifficulty difficulty) { this.difficulty = difficulty; }
    public PriorityLevel getImportance() { return importance; }
    public void setImportance(PriorityLevel importance) { this.importance = importance; }
    public List<String> getTopics() { return topics; }
    public void setTopics(List<String> topics) { this.topics = topics; }
    public int getEstimatedHours() { return estimatedHours; }
    public void setEstimatedHours(int estimatedHours) { this.estimatedHours = estimatedHours; }
    public int getSequenceOrder() { return sequenceOrder; }
    public void setSequenceOrder(int sequenceOrder) { this.sequenceOrder = sequenceOrder; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Instant getCreatedAt() { return createdAt; }
}
