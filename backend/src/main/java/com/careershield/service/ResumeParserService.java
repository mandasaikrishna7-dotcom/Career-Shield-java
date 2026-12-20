package com.careershield.service;

import com.careershield.ai.DualAiOrchestrator;
import com.careershield.ai.LlmJsonResult;
import com.careershield.entity.SkillCategory;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ResumeParserService {

    private static final long MAX_RESUME_BYTES = 5L * 1024 * 1024;

    private static final Map<String, List<Pattern>> TECHNICAL_SKILLS = new LinkedHashMap<>();
    private static final Map<String, List<Pattern>> SOFT_SKILLS = new LinkedHashMap<>();
    private static final Map<String, List<String>> INDUSTRY_BENCHMARKS = new LinkedHashMap<>();

    static {
        addTech("HTML", "\\bhtml5?\\b");
        addTech("CSS", "\\bcss3?\\b", "\\bsass\\b", "\\bscss\\b");
        addTech("JavaScript", "\\bjavascript\\b", "\\bjs\\b", "\\becmascript\\b");
        addTech("TypeScript", "\\btypescript\\b", "\\bts\\b");
        addTech("React", "\\breact(?:\\.js|js)?\\b");
        addTech("Next.js", "\\bnext(?:\\.js|js)\\b");
        addTech("Tailwind CSS", "\\btailwind(?:\\s*css)?\\b");
        addTech("Node.js", "\\bnode(?:\\.js|js)?\\b");
        addTech("Express.js", "\\bexpress(?:\\.js|js)?\\b");
        addTech("Python", "\\bpython\\b");
        addTech("FastAPI", "\\bfastapi\\b");
        addTech("Django", "\\bdjango\\b");
        addTech("Flask", "\\bflask\\b");
        addTech("Java", "\\bjava\\b");
        addTech("Spring Boot", "\\bspring\\s*boot\\b");
        addTech("C++", "\\bc\\+\\+\\b");
        addTech("SQL", "\\bsql\\b");
        addTech("PostgreSQL", "\\bpostgres(?:ql)?\\b");
        addTech("MySQL", "\\bmysql\\b");
        addTech("MongoDB", "\\bmongodb\\b", "\\bmongo\\b");
        addTech("Redis", "\\bredis\\b");
        addTech("REST APIs", "\\brest(?:ful)?\\s*apis?\\b");
        addTech("Docker", "\\bdocker\\b");
        addTech("Kubernetes", "\\bkubernetes\\b", "\\bk8s\\b");
        addTech("AWS", "\\baws\\b", "\\bamazon web services\\b");
        addTech("Git", "\\bgit\\b", "\\bgithub\\b", "\\bgitlab\\b");
        addTech("CI/CD", "\\bci/?cd\\b", "\\bgithub actions\\b");
        addTech("Linux", "\\blinux\\b", "\\bubuntu\\b");
        addTech("Machine Learning", "\\bmachine learning\\b", "\\bml\\b");
        addTech("NLP", "\\bnlp\\b", "\\bnatural language processing\\b");
        addTech("PyTorch", "\\bpytorch\\b");
        addTech("Scikit-Learn", "\\bscikit-?learn\\b", "\\bsklearn\\b");
        addTech("Pandas", "\\bpandas\\b");
        addTech("Testing", "\\bjest\\b", "\\bvitest\\b", "\\bpytest\\b", "\\bplaywright\\b", "\\bjunit\\b", "\\bunit testing\\b");
        addTech("System Design", "\\bsystem design\\b", "\\bmicroservices\\b");

        addSoft("Communication", "\\bcommunication\\b", "\\bcommunicate\\b", "\\bpresented\\b");
        addSoft("Team Collaboration", "\\bcollaboration\\b", "\\bcollaborated\\b", "\\bteamwork\\b", "\\bcross-functional\\b");
        addSoft("Problem Solving", "\\bproblem[- ]solving\\b", "\\btroubleshoot(?:ing)?\\b", "\\bdebugging\\b");
        addSoft("Leadership", "\\bleadership\\b", "\\bled\\b", "\\bmentored\\b");
        addSoft("Agile", "\\bagile\\b", "\\bscrum\\b", "\\bsprint\\b");
        addSoft("Analytical Thinking", "\\banalytical\\b", "\\banalysis\\b");

        INDUSTRY_BENCHMARKS.put("Full Stack Developer", List.of(
            "HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js",
            "Node.js", "Express.js", "PostgreSQL", "REST APIs", "Git", "Docker", "Testing"
        ));
        INDUSTRY_BENCHMARKS.put("Frontend Engineer", List.of(
            "HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js",
            "Tailwind CSS", "REST APIs", "Git", "Testing"
        ));
        INDUSTRY_BENCHMARKS.put("Backend Engineer", List.of(
            "Java", "Spring Boot", "Python", "MySQL", "PostgreSQL", "SQL", "REST APIs", "Docker", "Testing", "Git"
        ));
        INDUSTRY_BENCHMARKS.put("AI / Machine Learning Engineer", List.of(
            "Python", "SQL", "PostgreSQL", "FastAPI", "Machine Learning", "Scikit-Learn", "Pandas", "PyTorch", "NLP", "Docker", "Git"
        ));
        INDUSTRY_BENCHMARKS.put("Default", List.of(
            "Python", "JavaScript", "TypeScript", "React", "Node.js", "PostgreSQL", "REST APIs", "Git", "Docker", "Testing"
        ));
    }

    private static void addTech(String canonical, String... regexes) {
        List<Pattern> list = new ArrayList<>();
        for (String r : regexes) list.add(Pattern.compile(r, Pattern.CASE_INSENSITIVE));
        TECHNICAL_SKILLS.put(canonical, list);
    }

    private static void addSoft(String canonical, String... regexes) {
        List<Pattern> list = new ArrayList<>();
        for (String r : regexes) list.add(Pattern.compile(r, Pattern.CASE_INSENSITIVE));
        SOFT_SKILLS.put(canonical, list);
    }

    private final DualAiOrchestrator dualAiOrchestrator;

    public ResumeParserService(DualAiOrchestrator dualAiOrchestrator) {
        this.dualAiOrchestrator = dualAiOrchestrator;
    }

    public record ExtractedSkillDto(String name, SkillCategory category, double confidence) {}

    public List<String> extractCanonicalSkillsFromText(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        String lowerText = text.toLowerCase(Locale.ROOT);
        List<String> found = new ArrayList<>();
        for (Map.Entry<String, List<Pattern>> e : TECHNICAL_SKILLS.entrySet()) {
            if (e.getValue().stream().anyMatch(p -> p.matcher(lowerText).find())) {
                found.add(e.getKey());
            }
        }
        return found;
    }

    public record ParsedResumeResult(
        String rawText,
        Map<String, String> parsedContact,
        List<Map<String, Object>> parsedEducation,
        List<Map<String, Object>> parsedProjects,
        List<Map<String, Object>> parsedExperience,
        List<String> parsedCertifications,
        List<ExtractedSkillDto> extractedSkills,
        List<String> missingSkills,
        List<String> strengths,
        List<String> weaknesses,
        List<String> suggestions,
        int qualityScore,
        String analysisProvider
    ) {}

    public String validateAndExtractText(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select a PDF or DOCX resume file.");
        }
        String fileName = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().trim();
        String lower = fileName.toLowerCase(Locale.ROOT);
        boolean isPdf = lower.endsWith(".pdf");
        boolean isDocx = lower.endsWith(".docx");
        if (!isPdf && !isDocx) {
            throw new IllegalArgumentException("Invalid file extension. Please upload a .pdf or .docx file.");
        }
        byte[] bytes = file.getBytes();
        if (bytes.length == 0) {
            throw new IllegalArgumentException("Uploaded file is empty.");
        }
        if (bytes.length > MAX_RESUME_BYTES) {
            throw new IllegalArgumentException("File exceeds the 5MB maximum size limit.");
        }
        if (isPdf) {
            if (bytes.length < 4 || !(bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F')) {
                throw new IllegalArgumentException("File contents do not match a valid PDF document.");
            }
            try (PDDocument doc = Loader.loadPDF(bytes)) {
                String text = new PDFTextStripper().getText(doc);
                if (text.trim().length() < 20) {
                    throw new IllegalArgumentException("Could not extract sufficient readable text from this PDF.");
                }
                return text.trim();
            }
        } else {
            if (bytes.length < 2 || bytes[0] != 0x50 || bytes[1] != 0x4B) {
                throw new IllegalArgumentException("File contents do not match a valid DOCX archive.");
            }
            try (XWPFDocument doc = new XWPFDocument(new ByteArrayInputStream(bytes));
                 XWPFWordExtractor extractor = new XWPFWordExtractor(doc)) {
                String text = extractor.getText();
                if (text.trim().length() < 20) {
                    throw new IllegalArgumentException("Could not extract sufficient readable text from this DOCX.");
                }
                return text.trim();
            }
        }
    }

    public ParsedResumeResult analyzeResume(String rawText, String targetRole) {
        ParsedResumeResult baseline = parseRuleBased(rawText, targetRole);

        String prompt = "Analyze the resume text strictly using only skills, education, projects, and experience explicitly stated below. "
            + "Do not invent credentials or skills. Keep each bullet concise (<= 140 chars), return up to 6 items per feedback list, "
            + "list missingSkills as concise skill names absent from the resume, and score qualityScore as an integer from 0 to 100.\n"
            + "Target Role: " + (targetRole == null || targetRole.isBlank() ? "Software Engineer" : targetRole) + "\n\n"
            + "Resume Text:\n" + rawText.substring(0, Math.min(rawText.length(), 6000));

        Map<String, Object> properties = Map.of(
            "extractedSkills", Map.of("type", "array", "items", Map.of("type", "string")),
            "strengths", Map.of("type", "array", "items", Map.of("type", "string")),
            "weaknesses", Map.of("type", "array", "items", Map.of("type", "string")),
            "suggestions", Map.of("type", "array", "items", Map.of("type", "string")),
            "missingSkills", Map.of("type", "array", "items", Map.of("type", "string")),
            "qualityScore", Map.of("type", "integer")
        );
        List<String> required = List.of("extractedSkills", "strengths", "weaknesses", "suggestions", "missingSkills", "qualityScore");

        Map<String, Object> openAiSchema = Map.of(
            "name", "resume_analysis",
            "strict", true,
            "schema", Map.of(
                "type", "object",
                "properties", properties,
                "required", required,
                "additionalProperties", false
            )
        );

        Map<String, Object> geminiSchema = Map.of(
            "type", "OBJECT",
            "properties", Map.of(
                "extractedSkills", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")),
                "strengths", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")),
                "weaknesses", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")),
                "suggestions", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")),
                "missingSkills", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")),
                "qualityScore", Map.of("type", "INTEGER")
            ),
            "required", required
        );

        Optional<LlmJsonResult> llmOpt = dualAiOrchestrator.executeJson(
            "resume_analysis",
            "You are a factual technical resume analyst. Respond strictly matching the JSON schema.",
            prompt,
            openAiSchema,
            geminiSchema
        );
        if (llmOpt.isEmpty()) {
            return baseline;
        }

        LlmJsonResult llmResult = llmOpt.get();
        JsonNode parsed = llmResult.payload();
        if (!parsed.isObject() || !parsed.has("qualityScore")) {
            return baseline;
        }

        List<ExtractedSkillDto> skills = new ArrayList<>(baseline.extractedSkills());
        Set<String> seenSkills = new HashSet<>();
        for (ExtractedSkillDto s : skills) seenSkills.add(s.name().toLowerCase(Locale.ROOT));
        String lowerRaw = rawText.toLowerCase(Locale.ROOT);
        for (JsonNode node : parsed.path("extractedSkills")) {
            String skillName = node.asText("").trim();
            if (skillName.isEmpty() || skillName.length() > 40) continue;
            String low = skillName.toLowerCase(Locale.ROOT);
            if (!seenSkills.contains(low) && Pattern.compile("(?<!\\w)" + Pattern.quote(low) + "(?!\\w)").matcher(lowerRaw).find()) {
                skills.add(new ExtractedSkillDto(skillName, SkillCategory.TECHNICAL, 0.90));
                seenSkills.add(low);
            }
        }

        List<String> strengths = readStringList(parsed.path("strengths"), 6, baseline.strengths());
        List<String> weaknesses = readStringList(parsed.path("weaknesses"), 6, baseline.weaknesses());
        List<String> suggestions = readStringList(parsed.path("suggestions"), 6, baseline.suggestions());
        List<String> missing = mergeMissing(baseline.missingSkills(), readStringList(parsed.path("missingSkills"), 8, List.of()), seenSkills);
        int score = Math.max(0, Math.min(100, parsed.path("qualityScore").asInt(baseline.qualityScore())));

        return new ParsedResumeResult(
            baseline.rawText(), baseline.parsedContact(), baseline.parsedEducation(),
            baseline.parsedProjects(), baseline.parsedExperience(), baseline.parsedCertifications(),
            skills, missing, strengths, weaknesses, suggestions, score, llmResult.providerTag()
        );
    }

    private List<String> readStringList(JsonNode arrayNode, int limit, List<String> fallback) {
        if (!arrayNode.isArray() || arrayNode.isEmpty()) return fallback;
        List<String> items = new ArrayList<>();
        for (JsonNode n : arrayNode) {
            String v = n.asText("").trim();
            if (!v.isEmpty()) items.add(v);
            if (items.size() >= limit) break;
        }
        return items.isEmpty() ? fallback : items;
    }

    private List<String> mergeMissing(List<String> baseline, List<String> llmMissing, Set<String> extractedLower) {
        List<String> merged = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        List<String> combined = new ArrayList<>();
        combined.addAll(baseline.subList(0, Math.min(5, baseline.size())));
        combined.addAll(llmMissing);
        if (baseline.size() > 5) combined.addAll(baseline.subList(5, baseline.size()));
        for (String item : combined) {
            String low = item.toLowerCase(Locale.ROOT);
            if (!extractedLower.contains(low) && seen.add(low)) {
                merged.add(item);
                if (merged.size() >= 8) break;
            }
        }
        return merged;
    }

    public ParsedResumeResult parseRuleBased(String rawText, String targetRole) {
        String lowerText = rawText.toLowerCase(Locale.ROOT);
        List<String> lines = Arrays.stream(rawText.split("\\R"))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();

        Map<String, String> contact = new LinkedHashMap<>();
        if (!lines.isEmpty()) {
            String first = lines.get(0).replaceAll("\\s+", " ").trim();
            int words = first.split("\\s+").length;
            if (words >= 2 && words <= 4 && !first.contains("@") && !first.matches(".*\\d.*")) {
                contact.put("name", first);
            }
        }
        Matcher emailM = Pattern.compile("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}").matcher(rawText);
        if (emailM.find()) contact.put("email", emailM.group());
        Matcher phoneM = Pattern.compile("(?:\\+?\\d{1,3}[\\s.-]?)?(?:\\(?\\d{3}\\)?[\\s.-]?)\\d{3}[\\s.-]?\\d{4}").matcher(rawText);
        if (phoneM.find()) contact.put("phone", phoneM.group());
        Matcher ghM = Pattern.compile("(?:https?://)?(?:www\\.)?github\\.com/[a-zA-Z0-9_-]+", Pattern.CASE_INSENSITIVE).matcher(rawText);
        if (ghM.find()) contact.put("github", ghM.group());

        List<ExtractedSkillDto> extracted = new ArrayList<>();
        Set<String> foundTechLower = new HashSet<>();
        int techCount = 0;
        int softCount = 0;
        for (Map.Entry<String, List<Pattern>> e : TECHNICAL_SKILLS.entrySet()) {
            if (e.getValue().stream().anyMatch(p -> p.matcher(lowerText).find())) {
                extracted.add(new ExtractedSkillDto(e.getKey(), SkillCategory.TECHNICAL, 0.92));
                foundTechLower.add(e.getKey().toLowerCase(Locale.ROOT));
                techCount++;
            }
        }
        for (Map.Entry<String, List<Pattern>> e : SOFT_SKILLS.entrySet()) {
            if (e.getValue().stream().anyMatch(p -> p.matcher(lowerText).find())) {
                extracted.add(new ExtractedSkillDto(e.getKey(), SkillCategory.SOFT, 0.86));
                softCount++;
            }
        }

        List<Map<String, Object>> education = new ArrayList<>();
        Pattern degPat = Pattern.compile("(B\\.?S\\.?|B\\.?Tech|B\\.?E\\.?|M\\.?S\\.?|M\\.?Tech|Bachelor|Master|Ph\\.?D\\.?|University|College)", Pattern.CASE_INSENSITIVE);
        for (String line : lines) {
            if (degPat.matcher(line).find()) {
                education.add(Map.of("entry", line.substring(0, Math.min(line.length(), 180))));
                if (education.size() >= 3) break;
            }
        }

        List<Map<String, Object>> projects = new ArrayList<>();
        List<Map<String, Object>> experience = new ArrayList<>();
        boolean inProjects = false;
        boolean inExp = false;
        for (String line : lines) {
            String norm = line.toLowerCase(Locale.ROOT).replaceAll("[:\\-_]+$", "").trim();
            if (norm.equals("projects") || norm.equals("academic projects") || norm.equals("key projects")) {
                inProjects = true; inExp = false; continue;
            }
            if (norm.equals("experience") || norm.equals("work experience") || norm.equals("internships")) {
                inExp = true; inProjects = false; continue;
            }
            if (norm.equals("education") || norm.equals("skills") || norm.equals("technical skills") || norm.equals("certifications")) {
                inProjects = false; inExp = false; continue;
            }
            if (inProjects && projects.size() < 4) projects.add(Map.of("title", line.substring(0, Math.min(line.length(), 180))));
            if (inExp && experience.size() < 4) experience.add(Map.of("entry", line.substring(0, Math.min(line.length(), 180))));
        }

        List<String> certs = new ArrayList<>();
        Matcher certM = Pattern.compile("(?:aws\\s+certified|google\\s+cloud|microsoft\\s+certified|certified\\s+kubernetes)[^\\n,;]*", Pattern.CASE_INSENSITIVE).matcher(rawText);
        while (certM.find() && certs.size() < 5) {
            certs.add(certM.group().trim());
        }

        List<String> benchmark = INDUSTRY_BENCHMARKS.getOrDefault(targetRole, INDUSTRY_BENCHMARKS.get("Default"));
        List<String> missing = new ArrayList<>();
        for (String b : benchmark) {
            if (!foundTechLower.contains(b.toLowerCase(Locale.ROOT))) {
                missing.add(b);
            }
        }

        int score = 0;
        if (contact.containsKey("email")) score += 8;
        if (contact.containsKey("phone") || contact.containsKey("github")) score += 7;
        if (!education.isEmpty()) score += 15;
        score += Math.min(25, techCount * 3);
        score += Math.min(10, softCount * 3);
        if (!projects.isEmpty()) score += 15; else if (lowerText.contains("project")) score += 8;
        if (!experience.isEmpty()) score += 10; else if (lowerText.contains("intern")) score += 6;
        if (!certs.isEmpty()) score += 5;
        if (Pattern.compile("\\b\\d+(?:\\.\\d+)?%|\\b\\d+\\+\\b|\\b\\d+x\\b").matcher(rawText).find()) score += 5;
        score = Math.max(10, Math.min(100, score));

        List<String> strengths = new ArrayList<>();
        List<String> weaknesses = new ArrayList<>();
        List<String> suggestions = new ArrayList<>();
        if (techCount >= 5) {
            strengths.add("Solid technical skill coverage detected across " + techCount + " industry skills.");
        } else {
            weaknesses.add("Limited technical keywords detected compared to target industry roles.");
            suggestions.add("Add a dedicated Technical Skills section listing languages, frameworks, and databases.");
        }
        if (!education.isEmpty()) strengths.add("Education credentials are clearly present in the resume.");
        else {
            weaknesses.add("Education details could not be clearly detected.");
            suggestions.add("Include your university, degree program, and expected graduation year.");
        }
        if (!projects.isEmpty()) strengths.add("Includes " + projects.size() + " project highlight(s) demonstrating implementation.");
        else {
            weaknesses.add("No dedicated Projects section detected.");
            suggestions.add("Add 2-3 academic or personal projects with tech stack and measurable impact.");
        }
        if (!missing.isEmpty()) {
            suggestions.add("Consider building projects with high-demand missing skills: " + String.join(", ", missing.subList(0, Math.min(4, missing.size()))) + ".");
        }

        return new ParsedResumeResult(
            rawText.substring(0, Math.min(rawText.length(), 20000)),
            contact, education, projects, experience, certs,
            extracted, missing.subList(0, Math.min(8, missing.size())),
            strengths, weaknesses, suggestions, score, "rule-based"
        );
    }
}
