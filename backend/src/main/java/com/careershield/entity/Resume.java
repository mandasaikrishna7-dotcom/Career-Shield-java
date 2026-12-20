package com.careershield.entity;

import com.careershield.entity.converter.MapListJsonConverter;
import com.careershield.entity.converter.StringListJsonConverter;
import com.careershield.entity.converter.StringMapJsonConverter;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "resumes", indexes = {
    @Index(name = "idx_resumes_student", columnList = "student_profile_id")
})
public class Resume {

    @Id
    @Column(length = 64)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_profile_id", nullable = false)
    private StudentProfile studentProfile;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "file_type", nullable = false, length = 255)
    private String fileType;

    @Column(name = "file_size_bytes", nullable = false)
    private int fileSizeBytes;

    @Column(name = "raw_text", nullable = false, columnDefinition = "TEXT")
    private String rawText;

    @Convert(converter = StringMapJsonConverter.class)
    @Column(name = "parsed_contact_json", nullable = false, columnDefinition = "TEXT")
    private Map<String, String> parsedContact = new LinkedHashMap<>();

    @Convert(converter = MapListJsonConverter.class)
    @Column(name = "parsed_education_json", nullable = false, columnDefinition = "TEXT")
    private List<Map<String, Object>> parsedEducation = new ArrayList<>();

    @Convert(converter = MapListJsonConverter.class)
    @Column(name = "parsed_projects_json", nullable = false, columnDefinition = "TEXT")
    private List<Map<String, Object>> parsedProjects = new ArrayList<>();

    @Convert(converter = MapListJsonConverter.class)
    @Column(name = "parsed_experience_json", nullable = false, columnDefinition = "TEXT")
    private List<Map<String, Object>> parsedExperience = new ArrayList<>();

    @Convert(converter = StringListJsonConverter.class)
    @Column(name = "parsed_certifications_json", nullable = false, columnDefinition = "TEXT")
    private List<String> parsedCertifications = new ArrayList<>();

    @Convert(converter = StringListJsonConverter.class)
    @Column(name = "missing_skills_json", nullable = false, columnDefinition = "TEXT")
    private List<String> missingSkills = new ArrayList<>();

    @Convert(converter = StringListJsonConverter.class)
    @Column(name = "strengths_json", nullable = false, columnDefinition = "TEXT")
    private List<String> strengths = new ArrayList<>();

    @Convert(converter = StringListJsonConverter.class)
    @Column(name = "weaknesses_json", nullable = false, columnDefinition = "TEXT")
    private List<String> weaknesses = new ArrayList<>();

    @Convert(converter = StringListJsonConverter.class)
    @Column(name = "suggestions_json", nullable = false, columnDefinition = "TEXT")
    private List<String> suggestions = new ArrayList<>();

    @Column(name = "quality_score", nullable = false)
    private int qualityScore;

    @Column(name = "analysis_provider", nullable = false, length = 128)
    private String analysisProvider = "rule-based";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @OneToMany(mappedBy = "resume", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExtractedSkill> extractedSkills = new ArrayList<>();

    @PrePersist
    protected void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID().toString();
        }
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public StudentProfile getStudentProfile() { return studentProfile; }
    public void setStudentProfile(StudentProfile studentProfile) { this.studentProfile = studentProfile; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getFileType() { return fileType; }
    public void setFileType(String fileType) { this.fileType = fileType; }
    public int getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(int fileSizeBytes) { this.fileSizeBytes = fileSizeBytes; }
    public String getRawText() { return rawText; }
    public void setRawText(String rawText) { this.rawText = rawText; }
    public Map<String, String> getParsedContact() { return parsedContact; }
    public void setParsedContact(Map<String, String> parsedContact) { this.parsedContact = parsedContact; }
    public List<Map<String, Object>> getParsedEducation() { return parsedEducation; }
    public void setParsedEducation(List<Map<String, Object>> parsedEducation) { this.parsedEducation = parsedEducation; }
    public List<Map<String, Object>> getParsedProjects() { return parsedProjects; }
    public void setParsedProjects(List<Map<String, Object>> parsedProjects) { this.parsedProjects = parsedProjects; }
    public List<Map<String, Object>> getParsedExperience() { return parsedExperience; }
    public void setParsedExperience(List<Map<String, Object>> parsedExperience) { this.parsedExperience = parsedExperience; }
    public List<String> getParsedCertifications() { return parsedCertifications; }
    public void setParsedCertifications(List<String> parsedCertifications) { this.parsedCertifications = parsedCertifications; }
    public List<String> getMissingSkills() { return missingSkills; }
    public void setMissingSkills(List<String> missingSkills) { this.missingSkills = missingSkills; }
    public List<String> getStrengths() { return strengths; }
    public void setStrengths(List<String> strengths) { this.strengths = strengths; }
    public List<String> getWeaknesses() { return weaknesses; }
    public void setWeaknesses(List<String> weaknesses) { this.weaknesses = weaknesses; }
    public List<String> getSuggestions() { return suggestions; }
    public void setSuggestions(List<String> suggestions) { this.suggestions = suggestions; }
    public int getQualityScore() { return qualityScore; }
    public void setQualityScore(int qualityScore) { this.qualityScore = qualityScore; }
    public String getAnalysisProvider() { return analysisProvider; }
    public void setAnalysisProvider(String analysisProvider) { this.analysisProvider = analysisProvider; }
    public Instant getCreatedAt() { return createdAt; }
    public List<ExtractedSkill> getExtractedSkills() { return extractedSkills; }
    public void setExtractedSkills(List<ExtractedSkill> extractedSkills) { this.extractedSkills = extractedSkills; }
}
