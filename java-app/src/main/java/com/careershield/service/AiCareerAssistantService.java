package com.careershield.service;

import com.careershield.ai.DualAiOrchestrator;
import com.careershield.ai.LlmJsonResult;
import com.careershield.entity.Job;
import com.careershield.entity.StudentProfile;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

@Service
public class AiCareerAssistantService {

    private final DualAiOrchestrator dualAiOrchestrator;
    private final ResumeParserService resumeParserService;

    public AiCareerAssistantService(DualAiOrchestrator dualAiOrchestrator, ResumeParserService resumeParserService) {
        this.dualAiOrchestrator = dualAiOrchestrator;
        this.resumeParserService = resumeParserService;
    }

    public record JobDescriptionAnalysis(
        List<String> requiredSkills,
        List<String> optionalSkills,
        String summary,
        String provider
    ) {}

    public record CareerGuidance(
        String explanation,
        List<String> actionTips,
        String provider
    ) {}

    /**
     * Extracts structured required/optional skills strictly grounded in the job title/description.
     * Falls back cleanly to deterministic canonical skill extraction when AI providers are disabled/unavailable.
     */
    public JobDescriptionAnalysis analyzeJobDescription(String title, String description) {
        String combined = (title == null ? "" : title) + "\n" + (description == null ? "" : description);
        List<String> deterministic = resumeParserService.extractCanonicalSkillsFromText(combined);
        List<String> detReq = deterministic.size() > 6 ? deterministic.subList(0, 6) : deterministic;
        List<String> detOpt = deterministic.size() > 6 ? deterministic.subList(6, Math.min(10, deterministic.size())) : List.of();
        JobDescriptionAnalysis baseline = new JobDescriptionAnalysis(
            detReq,
            detOpt,
            "Extracted " + deterministic.size() + " role skills directly from posting description.",
            "rule-based"
        );

        if (combined.isBlank()) {
            return baseline;
        }

        String prompt = "Extract only technical or soft skills explicitly mentioned in this job posting. "
            + "Do not invent skills not present in the text. Separate into requiredSkills and optionalSkills, plus a 1-sentence summary.\n"
            + "Title: " + (title == null ? "" : title) + "\nDescription:\n" + combined.substring(0, Math.min(combined.length(), 4000));

        Map<String, Object> openAiSchema = Map.of(
            "name", "job_description_analysis",
            "strict", true,
            "schema", Map.of(
                "type", "object",
                "properties", Map.of(
                    "requiredSkills", Map.of("type", "array", "items", Map.of("type", "string")),
                    "optionalSkills", Map.of("type", "array", "items", Map.of("type", "string")),
                    "summary", Map.of("type", "string")
                ),
                "required", List.of("requiredSkills", "optionalSkills", "summary"),
                "additionalProperties", false
            )
        );
        Map<String, Object> geminiSchema = Map.of(
            "type", "OBJECT",
            "properties", Map.of(
                "requiredSkills", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")),
                "optionalSkills", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")),
                "summary", Map.of("type", "STRING")
            ),
            "required", List.of("requiredSkills", "optionalSkills", "summary")
        );

        Optional<LlmJsonResult> llmOpt = dualAiOrchestrator.executeJson(
            "job_description_analysis",
            "You are a technical job-description parser. Respond strictly matching the JSON schema.",
            prompt,
            openAiSchema,
            geminiSchema
        );
        if (llmOpt.isEmpty()) {
            return baseline;
        }

        LlmJsonResult res = llmOpt.get();
        String lowerCombined = combined.toLowerCase(Locale.ROOT);
        List<String> req = filterGroundedSkills(res.payload().path("requiredSkills"), lowerCombined, detReq, 8);
        Set<String> reqSet = new HashSet<>();
        for (String r : req) reqSet.add(r.toLowerCase(Locale.ROOT));
        List<String> opt = filterGroundedSkills(res.payload().path("optionalSkills"), lowerCombined, detOpt, 6)
            .stream().filter(s -> !reqSet.contains(s.toLowerCase(Locale.ROOT))).toList();
        String summary = nonBlankOr(res.payload().path("summary").asText(""), baseline.summary());
        return new JobDescriptionAnalysis(req, opt, summary, res.providerTag());
    }

    /**
     * Generates an explainable narrative for an already-computed deterministic matchScore.
     * Never alters matchScore, matchedSkills, or missingSkills.
     */
    public String enhanceJobMatchExplanation(StudentProfile student, Job job, MatchingService.JobMatchResult match) {
        String prompt = "Write a concise (max 2 sentences) objective match explanation grounded strictly in these facts:\n"
            + "Role: " + job.getTitle() + " at " + job.getCompany().getName() + "\n"
            + "Deterministic Score: " + match.matchScore() + "%\n"
            + "Matched Skills: " + String.join(", ", match.matchedSkills()) + "\n"
            + "Missing Skills: " + String.join(", ", match.missingSkills()) + "\n"
            + "Student Education: " + (student.getDegree() == null ? "Not specified" : student.getDegree());

        Map<String, Object> openAiSchema = Map.of(
            "name", "job_match_explanation",
            "strict", true,
            "schema", Map.of(
                "type", "object",
                "properties", Map.of("explanation", Map.of("type", "string")),
                "required", List.of("explanation"),
                "additionalProperties", false
            )
        );
        Map<String, Object> geminiSchema = Map.of(
            "type", "OBJECT",
            "properties", Map.of("explanation", Map.of("type", "STRING")),
            "required", List.of("explanation")
        );

        Optional<LlmJsonResult> llmOpt = dualAiOrchestrator.executeJson(
            "job_match_explanation",
            "You explain verified candidate-job compatibility scores concisely without altering scores or inventing skills.",
            prompt,
            openAiSchema,
            geminiSchema
        );
        if (llmOpt.isEmpty()) {
            return match.explanation();
        }
        String text = llmOpt.get().payload().path("explanation").asText("").trim();
        return text.isEmpty() ? match.explanation() : text;
    }

    /**
     * Produces skill-gap coaching insight strictly from verified availableSkills and missingSkills.
     */
    public CareerGuidance explainSkillGap(StudentProfile student, MatchingService.SkillGapResult gap) {
        String defaultSummary = gap.missingSkills().isEmpty()
            ? "You satisfy 100% of verified skills for " + gap.targetTitle() + "."
            : "Readiness is " + gap.completionPercentage() + "% for " + gap.targetTitle()
              + ". Focus first on: " + String.join(", ", gap.missingSkills().subList(0, Math.min(3, gap.missingSkills().size()))) + ".";
        List<String> defaultTips = gap.missingSkills().stream()
            .limit(3)
            .map(sk -> "Build one verifiable project artifact demonstrating " + sk + ".")
            .toList();

        if (gap.missingSkills().isEmpty()) {
            return new CareerGuidance(defaultSummary, defaultTips, "rule-based");
        }

        String prompt = "Target Role: " + gap.targetTitle() + " (" + gap.completionPercentage() + "% ready)\n"
            + "Verified Student Skills: " + String.join(", ", student.getTechnicalSkills()) + "\n"
            + "Missing Target Skills: " + String.join(", ", gap.missingSkills()) + "\n"
            + "Explain the skill gap in <= 2 sentences and give up to 3 practical project/study action tips without inventing student skills.";

        return runGuidanceQuery("skill_gap_explanation", prompt, defaultSummary, defaultTips);
    }

    /**
     * Generates personalized study-order tips complementing curated MySQL LearningResources without replacing resource URLs.
     */
    public CareerGuidance personalizeLearningRecommendations(StudentProfile student, MatchingService.SkillGapResult gap) {
        List<String> stepTitles = gap.roadmap().stream().map(MatchingService.RoadmapStep::skillName).toList();
        String defaultSummary = stepTitles.isEmpty()
            ? "No pending study tracks — all core skills are verified."
            : "Prioritized learning path across " + stepTitles.size() + " gap skill(s): " + String.join(" -> ", stepTitles) + ".";
        List<String> defaultTips = gap.roadmap().stream()
            .limit(3)
            .map(s -> "Step " + s.sequenceOrder() + " (" + s.skillName() + "): complete ~" + s.estimatedHours() + "h track via " + s.provider() + ".")
            .toList();

        if (stepTitles.isEmpty()) {
            return new CareerGuidance(defaultSummary, defaultTips, "rule-based");
        }

        String prompt = "Student existing skills: " + String.join(", ", student.getTechnicalSkills()) + "\n"
            + "Ordered gap roadmap skills: " + String.join(" -> ", stepTitles) + "\n"
            + "Summarize how to tackle this roadmap efficiently in <= 2 sentences and provide up to 3 concrete hands-on sprint tips.";

        return runGuidanceQuery("learning_recommendations", prompt, defaultSummary, defaultTips);
    }

    private CareerGuidance runGuidanceQuery(String taskName, String prompt, String fallbackSummary, List<String> fallbackTips) {
        Map<String, Object> openAiSchema = Map.of(
            "name", taskName,
            "strict", true,
            "schema", Map.of(
                "type", "object",
                "properties", Map.of(
                    "explanation", Map.of("type", "string"),
                    "actionTips", Map.of("type", "array", "items", Map.of("type", "string"))
                ),
                "required", List.of("explanation", "actionTips"),
                "additionalProperties", false
            )
        );
        Map<String, Object> geminiSchema = Map.of(
            "type", "OBJECT",
            "properties", Map.of(
                "explanation", Map.of("type", "STRING"),
                "actionTips", Map.of("type", "ARRAY", "items", Map.of("type", "STRING"))
            ),
            "required", List.of("explanation", "actionTips")
        );

        Optional<LlmJsonResult> llmOpt = dualAiOrchestrator.executeJson(
            taskName,
            "You are a factual technical career advisor. Respond strictly matching the JSON schema.",
            prompt,
            openAiSchema,
            geminiSchema
        );
        if (llmOpt.isEmpty()) {
            return new CareerGuidance(fallbackSummary, fallbackTips, "rule-based");
        }
        LlmJsonResult res = llmOpt.get();
        String exp = nonBlankOr(res.payload().path("explanation").asText(""), fallbackSummary);
        List<String> tips = new ArrayList<>();
        for (JsonNode n : res.payload().path("actionTips")) {
            String t = n.asText("").trim();
            if (!t.isEmpty()) tips.add(t);
            if (tips.size() >= 3) break;
        }
        if (tips.isEmpty()) tips = fallbackTips;
        return new CareerGuidance(exp, tips, res.providerTag());
    }

    private List<String> filterGroundedSkills(JsonNode arr, String lowerText, List<String> fallback, int limit) {
        if (!arr.isArray() || arr.isEmpty()) return fallback;
        List<String> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (JsonNode n : arr) {
            String name = n.asText("").trim();
            if (name.isEmpty() || name.length() > 40) continue;
            String low = name.toLowerCase(Locale.ROOT);
            if (!seen.contains(low) && Pattern.compile("(?<!\\w)" + Pattern.quote(low) + "(?!\\w)").matcher(lowerText).find()) {
                out.add(name);
                seen.add(low);
            }
            if (out.size() >= limit) break;
        }
        return out.isEmpty() ? fallback : out;
    }

    private String nonBlankOr(String candidate, String fallback) {
        return (candidate == null || candidate.isBlank()) ? fallback : candidate.trim();
    }
}
