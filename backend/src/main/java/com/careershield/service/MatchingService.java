package com.careershield.service;

import com.careershield.entity.*;
import com.careershield.repository.LearningResourceRepository;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.stereotype.Service;

@Service
public class MatchingService {

    public static final Map<String, List<SkillSpec>> CAREER_TRACKS = new LinkedHashMap<>();

    static {
        CAREER_TRACKS.put("Full Stack Developer", List.of(
            new SkillSpec("HTML", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.MEDIUM),
            new SkillSpec("CSS", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.MEDIUM),
            new SkillSpec("JavaScript", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("TypeScript", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("React", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("Node.js", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("Express.js", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("PostgreSQL", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("REST APIs", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("Docker", SkillRequirementType.OPTIONAL, SkillCategory.TOOL, PriorityLevel.MEDIUM)
        ));
        CAREER_TRACKS.put("AI / Machine Learning Engineer", List.of(
            new SkillSpec("Python", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("SQL", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("PostgreSQL", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.MEDIUM),
            new SkillSpec("FastAPI", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("Pandas", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("Scikit-Learn", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("NLP", SkillRequirementType.OPTIONAL, SkillCategory.TECHNICAL, PriorityLevel.MEDIUM),
            new SkillSpec("Docker", SkillRequirementType.REQUIRED, SkillCategory.TOOL, PriorityLevel.MEDIUM)
        ));
        CAREER_TRACKS.put("Cloud & DevOps Engineer", List.of(
            new SkillSpec("Linux", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("Git", SkillRequirementType.REQUIRED, SkillCategory.TOOL, PriorityLevel.HIGH),
            new SkillSpec("Docker", SkillRequirementType.REQUIRED, SkillCategory.TOOL, PriorityLevel.HIGH),
            new SkillSpec("Kubernetes", SkillRequirementType.REQUIRED, SkillCategory.TOOL, PriorityLevel.HIGH),
            new SkillSpec("AWS", SkillRequirementType.REQUIRED, SkillCategory.TECHNICAL, PriorityLevel.HIGH),
            new SkillSpec("CI/CD", SkillRequirementType.REQUIRED, SkillCategory.TOOL, PriorityLevel.MEDIUM),
            new SkillSpec("Python", SkillRequirementType.OPTIONAL, SkillCategory.TECHNICAL, PriorityLevel.LOW)
        ));
    }

    private static final Map<String, RoadmapDefault> ROADMAP_DEFAULTS = Map.of(
        "Node.js", new RoadmapDefault(ResourceDifficulty.BEGINNER, PriorityLevel.HIGH,
            List.of("Event Loop & Async I/O", "Modules & npm", "HTTP Servers", "Streams"),
            "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs", 8),
        "Express.js", new RoadmapDefault(ResourceDifficulty.INTERMEDIATE, PriorityLevel.HIGH,
            List.of("REST Routing", "Middleware", "Error Handling", "Input Validation"),
            "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Express_Nodejs", 10),
        "PostgreSQL", new RoadmapDefault(ResourceDifficulty.BEGINNER, PriorityLevel.HIGH,
            List.of("Relational Modeling", "Joins & Aggregations", "Indexing", "Transactions"),
            "https://www.postgresql.org/docs/current/tutorial.html", 12),
        "REST APIs", new RoadmapDefault(ResourceDifficulty.INTERMEDIATE, PriorityLevel.HIGH,
            List.of("HTTP Methods & Status Codes", "Auth & JWT", "Pagination", "OpenAPI"),
            "https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design", 6),
        "Docker", new RoadmapDefault(ResourceDifficulty.INTERMEDIATE, PriorityLevel.MEDIUM,
            List.of("Dockerfiles", "Images & Containers", "Docker Compose", "Networking"),
            "https://docs.docker.com/get-started/", 7),
        "FastAPI", new RoadmapDefault(ResourceDifficulty.BEGINNER, PriorityLevel.HIGH,
            List.of("Path & Query Params", "Pydantic Models", "Async Dependencies", "Testing"),
            "https://fastapi.tiangolo.com/tutorial/", 8),
        "Testing", new RoadmapDefault(ResourceDifficulty.INTERMEDIATE, PriorityLevel.MEDIUM,
            List.of("Unit Assertions", "Mocking", "API Integration Tests", "E2E Workflows"),
            "https://vitest.dev/guide/", 6),
        "Kubernetes", new RoadmapDefault(ResourceDifficulty.ADVANCED, PriorityLevel.MEDIUM,
            List.of("Pods & Deployments", "Services", "ConfigMaps & Secrets", "Autoscaling"),
            "https://kubernetes.io/docs/tutorials/kubernetes-basics/", 14),
        "AWS", new RoadmapDefault(ResourceDifficulty.INTERMEDIATE, PriorityLevel.HIGH,
            List.of("IAM", "EC2 & ECS", "RDS PostgreSQL", "S3"),
            "https://aws.amazon.com/training/", 12)
    );

    private static final Map<String, Integer> EDU_RANKS = Map.of(
        "high school", 1,
        "associate", 2,
        "bachelor", 3,
        "b.s", 3,
        "b.tech", 3,
        "b.e", 3,
        "master", 4,
        "m.s", 4,
        "m.tech", 4,
        "phd", 5
    );

    private final LearningResourceRepository learningResourceRepository;

    public MatchingService(LearningResourceRepository learningResourceRepository) {
        this.learningResourceRepository = learningResourceRepository;
    }

    public record SkillSpec(
        String skillName,
        SkillRequirementType requirementType,
        SkillCategory category,
        PriorityLevel priority
    ) {}

    private record RoadmapDefault(
        ResourceDifficulty difficulty,
        PriorityLevel importance,
        List<String> topics,
        String url,
        int estimatedHours
    ) {}

    public record MatchBreakdown(
        double technical,
        double softSkills,
        double education,
        double experience,
        double projectsAndCertifications
    ) {}

    public record JobMatchResult(
        String jobId,
        int matchScore,
        List<String> matchedSkills,
        List<String> missingSkills,
        MatchBreakdown breakdown,
        String explanation
    ) {}

    public record RoadmapStep(
        String skillName,
        String title,
        String provider,
        ResourceDifficulty difficulty,
        PriorityLevel importance,
        List<String> topics,
        String url,
        int estimatedHours,
        int sequenceOrder,
        String description
    ) {}

    public record SkillGapResult(
        String targetTitle,
        List<String> availableSkills,
        List<String> missingSkills,
        int completionPercentage,
        List<RoadmapStep> roadmap
    ) {}

    private int educationRank(String text) {
        if (text == null || text.isBlank()) {
            return 0;
        }
        String lower = text.toLowerCase(Locale.ROOT);
        for (Map.Entry<String, Integer> entry : EDU_RANKS.entrySet()) {
            if (lower.contains(entry.getKey())) {
                return entry.getValue();
            }
        }
        return 2;
    }

    public JobMatchResult computeJobMatch(StudentProfile student, Job job) {
        Set<String> studentAll = new HashSet<>();
        if (student != null) {
            for (String s : student.getTechnicalSkills()) {
                if (s != null && !s.isBlank()) studentAll.add(s.trim().toLowerCase(Locale.ROOT));
            }
            for (String s : student.getSoftSkills()) {
                if (s != null && !s.isBlank()) studentAll.add(s.trim().toLowerCase(Locale.ROOT));
            }
        }

        List<JobSkill> jobSkills = job.getSkills() == null ? List.of() : job.getSkills();
        List<JobSkill> techJobs = jobSkills.stream()
            .filter(s -> s.getCategory() != SkillCategory.SOFT)
            .toList();
        List<JobSkill> softJobs = jobSkills.stream()
            .filter(s -> s.getCategory() == SkillCategory.SOFT)
            .toList();

        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();

        double techScore;
        if (!techJobs.isEmpty()) {
            double totalWeight = 0.0;
            double earnedWeight = 0.0;
            for (JobSkill js : techJobs) {
                String name = js.getSkillName().trim();
                double weight = js.getRequirementType() == SkillRequirementType.REQUIRED ? 2.0 : 1.0;
                totalWeight += weight;
                if (studentAll.contains(name.toLowerCase(Locale.ROOT))) {
                    earnedWeight += weight;
                    matched.add(name);
                } else {
                    missing.add(name);
                }
            }
            techScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 50.0 * 100.0) / 100.0 : 50.0;
        } else {
            techScore = 40.0;
        }

        double softScore;
        if (!softJobs.isEmpty()) {
            int hits = 0;
            for (JobSkill js : softJobs) {
                String name = js.getSkillName().trim();
                if (studentAll.contains(name.toLowerCase(Locale.ROOT))) {
                    hits++;
                    matched.add(name);
                } else {
                    missing.add(name);
                }
            }
            softScore = Math.round(((double) hits / softJobs.size()) * 12.0 * 100.0) / 100.0;
        } else {
            boolean hasSoft = student != null && !student.getSoftSkills().isEmpty();
            softScore = hasSoft ? 10.0 : 6.0;
        }

        int studentEdu = educationRank(student != null ? student.getDegree() : null);
        int requiredEdu = educationRank(job.getMinEducation());
        double eduScore;
        if (requiredEdu == 0 || studentEdu >= requiredEdu) {
            eduScore = 13.0;
        } else if (studentEdu == requiredEdu - 1) {
            eduScore = 9.0;
        } else if (studentEdu > 0) {
            eduScore = 6.0;
        } else {
            eduScore = 4.0;
        }

        int expCount = student != null && student.getWorkExperience() != null ? student.getWorkExperience().size() : 0;
        double minExp = job.getMinExperienceYrs();
        double expScore;
        if (minExp <= 0) {
            expScore = expCount > 0 ? 12.0 : 8.0;
        } else {
            expScore = Math.min(12.0, Math.round((expCount / Math.max(1.0, minExp)) * 12.0 * 100.0) / 100.0);
        }

        int projCount = student != null && student.getProjects() != null ? student.getProjects().size() : 0;
        int certCount = student != null && student.getCertifications() != null ? student.getCertifications().size() : 0;
        double projCertScore = Math.min(13.0, projCount * 4.5 + certCount * 3.0);
        if (projCertScore == 0) {
            projCertScore = 2.0;
        }

        int totalScore = (int) Math.round(Math.max(0.0, Math.min(100.0, techScore + softScore + eduScore + expScore + projCertScore)));

        StringBuilder explanation = new StringBuilder();
        explanation.append("Matched ").append(matched.size()).append(" of ").append(jobSkills.size()).append(" job skills; ")
            .append("technical alignment ").append(Math.round(techScore)).append("/50; ")
            .append("education ").append(Math.round(eduScore)).append("/13; ")
            .append("projects & certs ").append(Math.round(projCertScore)).append("/13; ");
        if (!missing.isEmpty()) {
            explanation.append("key gaps: ").append(String.join(", ", missing.subList(0, Math.min(3, missing.size())))).append(".");
        } else {
            explanation.append("all listed skills satisfied.");
        }

        return new JobMatchResult(
            job.getId(),
            totalScore,
            matched,
            missing,
            new MatchBreakdown(
                Math.round(techScore * 10.0) / 10.0,
                Math.round(softScore * 10.0) / 10.0,
                Math.round(eduScore * 10.0) / 10.0,
                Math.round(expScore * 10.0) / 10.0,
                Math.round(projCertScore * 10.0) / 10.0
            ),
            explanation.toString()
        );
    }

    public SkillGapResult computeSkillGap(List<String> existingSkills, List<SkillSpec> requiredSkills, String targetTitle) {
        Set<String> existingLower = new HashSet<>();
        for (String s : existingSkills) {
            if (s != null && !s.isBlank()) {
                existingLower.add(s.trim().toLowerCase(Locale.ROOT));
            }
        }

        List<String> available = new ArrayList<>();
        List<SkillSpec> missingSpecs = new ArrayList<>();
        for (SkillSpec spec : requiredSkills) {
            String name = spec.skillName().trim();
            if (existingLower.contains(name.toLowerCase(Locale.ROOT))) {
                available.add(name);
            } else {
                missingSpecs.add(spec);
            }
        }

        List<String> missingNames = missingSpecs.stream().map(SkillSpec::skillName).toList();
        Map<String, LearningResource> dbResourceMap = new HashMap<>();
        if (!missingNames.isEmpty()) {
            for (LearningResource res : learningResourceRepository.findBySkillNameInOrderBySequenceOrderAsc(missingNames)) {
                dbResourceMap.putIfAbsent(res.getSkillName().toLowerCase(Locale.ROOT), res);
            }
        }

        List<RoadmapStep> rawSteps = new ArrayList<>();
        for (SkillSpec spec : missingSpecs) {
            String name = spec.skillName().trim();
            LearningResource dbRes = dbResourceMap.get(name.toLowerCase(Locale.ROOT));
            if (dbRes != null) {
                rawSteps.add(new RoadmapStep(
                    name,
                    dbRes.getTitle(),
                    dbRes.getProvider(),
                    dbRes.getDifficulty(),
                    dbRes.getImportance(),
                    dbRes.getTopics(),
                    dbRes.getUrl(),
                    dbRes.getEstimatedHours(),
                    dbRes.getSequenceOrder(),
                    dbRes.getDescription()
                ));
            } else {
                RoadmapDefault def = ROADMAP_DEFAULTS.getOrDefault(
                    name,
                    new RoadmapDefault(
                        ResourceDifficulty.INTERMEDIATE,
                        spec.priority(),
                        List.of(name + " Core Concepts", name + " Hands-On Project", name + " Best Practices"),
                        "https://developer.mozilla.org/en-US/search?q=" + URLEncoder.encode(name, StandardCharsets.UTF_8),
                        8
                    )
                );
                rawSteps.add(new RoadmapStep(
                    name,
                    name + " Mastery Track",
                    "Official Docs",
                    def.difficulty(),
                    def.importance(),
                    def.topics(),
                    def.url(),
                    def.estimatedHours(),
                    99,
                    null
                ));
            }
        }

        rawSteps.sort(Comparator
            .comparingInt((RoadmapStep s) -> difficultyRank(s.difficulty()))
            .thenComparingInt(s -> priorityRank(s.importance())));

        List<RoadmapStep> ordered = new ArrayList<>();
        for (int i = 0; i < rawSteps.size(); i++) {
            RoadmapStep s = rawSteps.get(i);
            ordered.add(new RoadmapStep(
                s.skillName(), s.title(), s.provider(), s.difficulty(), s.importance(),
                s.topics(), s.url(), s.estimatedHours(), i + 1, s.description()
            ));
        }

        int total = requiredSkills.size();
        int completionPct = total > 0 ? (int) Math.round(((double) available.size() / total) * 100.0) : 100;

        return new SkillGapResult(targetTitle, available, missingNames, completionPct, ordered);
    }

    private int difficultyRank(ResourceDifficulty d) {
        return switch (d) {
            case BEGINNER -> 1;
            case INTERMEDIATE -> 2;
            case ADVANCED -> 3;
        };
    }

    private int priorityRank(PriorityLevel p) {
        return switch (p) {
            case HIGH -> 1;
            case MEDIUM -> 2;
            case LOW -> 3;
        };
    }
}
