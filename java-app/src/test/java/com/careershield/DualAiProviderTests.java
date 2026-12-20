package com.careershield;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.careershield.ai.*;
import com.careershield.config.AiProperties;
import com.careershield.entity.Company;
import com.careershield.entity.Job;
import com.careershield.entity.StudentProfile;
import com.careershield.repository.LearningResourceRepository;
import com.careershield.service.AiCareerAssistantService;
import com.careershield.service.MatchingService;
import com.careershield.service.ResumeParserService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import javax.net.ssl.SSLSession;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class DualAiProviderTests {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String FAKE_GROQ_KEY = "gsk_test_secret_groq_value_123456";
    private static final String FAKE_GEMINI_KEY = "gemini_test_secret_value_abcdef";

    private AiProperties defaultProps(String mode) {
        AiProperties props = new AiProperties();
        props.setProvider(mode);
        props.getGroq().setApiKey(FAKE_GROQ_KEY);
        props.getGroq().setModel("openai/gpt-oss-20b");
        props.getGroq().setBaseUrl("https://api.groq.com/openai/v1");
        props.getGemini().setApiKey(FAKE_GEMINI_KEY);
        props.getGemini().setModel("gemini-3.5-flash-lite");
        props.getGemini().setBaseUrl("https://generativelanguage.googleapis.com/v1beta");
        return props;
    }

    private HttpResponse<String> stubResponse(HttpRequest req, int status, String body) {
        return new HttpResponse<>() {
            @Override public int statusCode() { return status; }
            @Override public HttpRequest request() { return req; }
            @Override public Optional<HttpResponse<String>> previousResponse() { return Optional.empty(); }
            @Override public HttpHeaders headers() { return HttpHeaders.of(Map.of(), (k, v) -> true); }
            @Override public String body() { return body; }
            @Override public Optional<SSLSession> sslSession() { return Optional.empty(); }
            @Override public URI uri() { return req.uri(); }
            @Override public HttpClient.Version version() { return HttpClient.Version.HTTP_2; }
        };
    }

    @Test
    void groqClientParsesStructuredJsonAndUsesBearerAuth() {
        AiProperties props = defaultProps("groq");
        String groqBody = """
            {
              "model": "openai/gpt-oss-20b",
              "choices": [{
                "message": {
                  "content": "{\\"extractedSkills\\":[\\"Java\\",\\"Spring Boot\\",\\"Kubernetes\\"],\\"strengths\\":[\\"Strong Java stack\\"],\\"weaknesses\\":[\\"Missing cloud metrics\\"],\\"suggestions\\":[\\"Quantify API latency\\"],\\"missingSkills\\":[\\"Docker\\"],\\"qualityScore\\":88}"
                }
              }]
            }
            """;

        GroqClient groq = new GroqClient(props, MAPPER, req -> {
            assertThat(req.uri().toString()).isEqualTo("https://api.groq.com/openai/v1/chat/completions");
            assertThat(req.headers().firstValue("Authorization")).contains("Bearer " + FAKE_GROQ_KEY);
            return stubResponse(req, 200, groqBody);
        });
        GeminiClient unusedGemini = new GeminiClient(props, MAPPER, req -> {
            throw new AssertionError("Gemini should not be called when provider=groq");
        });

        ResumeParserService parser = new ResumeParserService(new DualAiOrchestrator(props, groq, unusedGemini));
        // Note: "Kubernetes" is NOT in rawText -> must be filtered out by grounding check!
        String rawText = "Candidate Name\nEmail: dev@example.com\nEducation: B.S. CS\nSkills: Java, Spring Boot, Git\nProjects: Telemetry";
        ResumeParserService.ParsedResumeResult result = parser.analyzeResume(rawText, "Backend Engineer");

        assertThat(result.analysisProvider()).isEqualTo("groq:openai/gpt-oss-20b");
        assertThat(result.qualityScore()).isEqualTo(88);
        assertThat(result.extractedSkills()).extracting(ResumeParserService.ExtractedSkillDto::name)
            .contains("Java", "Spring Boot")
            .doesNotContain("Kubernetes");
    }

    @Test
    void geminiClientCallsNativeGenerateContentWithHeaderAuthAndParsesJson() {
        AiProperties props = defaultProps("gemini");
        String geminiBody = """
            {
              "modelVersion": "gemini-3.5-flash-lite",
              "candidates": [{
                "content": {
                  "parts": [{
                    "text": "{\\"extractedSkills\\":[\\"Python\\",\\"FastAPI\\"],\\"strengths\\":[\\"Clean Python ML stack\\"],\\"weaknesses\\":[\\"Add test coverage\\"],\\"suggestions\\":[\\"Include p95 latency\\"],\\"missingSkills\\":[\\"Docker\\"],\\"qualityScore\\":84}"
                  }]
                }
              }]
            }
            """;

        GroqClient unusedGroq = new GroqClient(props, MAPPER, req -> {
            throw new AssertionError("Groq should not be called when provider=gemini");
        });
        GeminiClient gemini = new GeminiClient(props, MAPPER, req -> {
            assertThat(req.uri().toString())
                .isEqualTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
            assertThat(req.uri().toString()).doesNotContain(FAKE_GEMINI_KEY);
            assertThat(req.headers().firstValue("x-goog-api-key")).contains(FAKE_GEMINI_KEY);
            return stubResponse(req, 200, geminiBody);
        });

        ResumeParserService parser = new ResumeParserService(new DualAiOrchestrator(props, unusedGroq, gemini));
        String rawText = "ML Engineer\nEmail: ml@example.com\nEducation: M.S. Data Science\nSkills: Python, FastAPI, SQL";
        ResumeParserService.ParsedResumeResult result = parser.analyzeResume(rawText, "AI / Machine Learning Engineer");

        assertThat(result.analysisProvider()).isEqualTo("gemini:gemini-3.5-flash-lite");
        assertThat(result.qualityScore()).isEqualTo(84);
        assertThat(result.extractedSkills()).extracting(ResumeParserService.ExtractedSkillDto::name).contains("Python", "FastAPI");
    }

    @Test
    void dualModeAvoidsDuplicateRequestsWhenGroqSucceedsAndFallsBackToGeminiOn429() {
        AiProperties props = defaultProps("dual");
        AtomicInteger groqCalls = new AtomicInteger();
        AtomicInteger geminiCalls = new AtomicInteger();

        String groqSuccess = """
            {"model":"openai/gpt-oss-20b","choices":[{"message":{"content":"{\\"extractedSkills\\":[\\"Java\\"],\\"strengths\\":[\\"S1\\"],\\"weaknesses\\":[\\"W1\\"],\\"suggestions\\":[\\"T1\\"],\\"missingSkills\\":[\\"Docker\\"],\\"qualityScore\\":90}"}}]}
            """;
        String geminiSuccess = """
            {"modelVersion":"gemini-3.5-flash-lite","candidates":[{"content":{"parts":[{"text":"{\\"extractedSkills\\":[\\"Java\\"],\\"strengths\\":[\\"Gemini strength\\"],\\"weaknesses\\":[\\"Gemini weakness\\"],\\"suggestions\\":[\\"Gemini tip\\"],\\"missingSkills\\":[\\"Docker\\"],\\"qualityScore\\":87}"}]}}]}
            """;

        // Case 1: Groq succeeds -> Gemini is NOT called
        GroqClient okGroq = new GroqClient(props, MAPPER, req -> {
            groqCalls.incrementAndGet();
            return stubResponse(req, 200, groqSuccess);
        });
        GeminiClient okGemini = new GeminiClient(props, MAPPER, req -> {
            geminiCalls.incrementAndGet();
            return stubResponse(req, 200, geminiSuccess);
        });
        ResumeParserService parser1 = new ResumeParserService(new DualAiOrchestrator(props, okGroq, okGemini));
        var res1 = parser1.analyzeResume("Dev\nEmail: d@example.com\nEducation: B.S.\nSkills: Java", "Backend Engineer");
        assertThat(res1.analysisProvider()).startsWith("groq:");
        assertThat(groqCalls.get()).isEqualTo(1);
        assertThat(geminiCalls.get()).isZero();

        // Case 2: Groq returns HTTP 429 -> automatically falls back to Gemini
        groqCalls.set(0);
        geminiCalls.set(0);
        GroqClient rateLimitedGroq = new GroqClient(props, MAPPER, req -> {
            groqCalls.incrementAndGet();
            return stubResponse(req, 429, "{\"error\":{\"message\":\"rate_limit_exceeded\"}}");
        });
        ResumeParserService parser2 = new ResumeParserService(new DualAiOrchestrator(props, rateLimitedGroq, okGemini));
        var res2 = parser2.analyzeResume("Dev\nEmail: d@example.com\nEducation: B.S.\nSkills: Java", "Backend Engineer");
        assertThat(res2.analysisProvider()).isEqualTo("gemini:gemini-3.5-flash-lite");
        assertThat(res2.qualityScore()).isEqualTo(87);
        assertThat(groqCalls.get()).isEqualTo(1);
        assertThat(geminiCalls.get()).isEqualTo(1);
    }

    @Test
    void dualModeFallsBackFromGeminiToRuleBasedWhenBothProvidersFail() {
        AiProperties props = defaultProps("dual");
        GroqClient failingGroq = new GroqClient(props, MAPPER, req ->
            stubResponse(req, 500, "{\"error\":\"upstream_unavailable\"}")
        );
        GeminiClient failingGemini = new GeminiClient(props, MAPPER, req ->
            stubResponse(req, 401, "{\"error\":{\"message\":\"Invalid API key " + FAKE_GEMINI_KEY + "\"}}")
        );

        // Verify direct client exceptions classify status properly and NEVER expose API keys
        assertThatThrownBy(() -> failingGroq.generateStructuredJson("sys", "user", Map.of(), Map.of()))
            .isInstanceOf(AiProviderException.class)
            .satisfies(ex -> {
                AiProviderException ape = (AiProviderException) ex;
                assertThat(ape.getErrorType()).isEqualTo(AiProviderException.ErrorType.SERVER_ERROR);
                assertThat(ape.getMessage()).doesNotContain(FAKE_GROQ_KEY);
            });

        assertThatThrownBy(() -> failingGemini.generateStructuredJson("sys", "user", Map.of(), Map.of()))
            .isInstanceOf(AiProviderException.class)
            .satisfies(ex -> {
                AiProviderException ape = (AiProviderException) ex;
                assertThat(ape.getErrorType()).isEqualTo(AiProviderException.ErrorType.AUTH_ERROR);
                assertThat(ape.getMessage()).doesNotContain(FAKE_GEMINI_KEY);
            });

        ResumeParserService parser = new ResumeParserService(new DualAiOrchestrator(props, failingGroq, failingGemini));
        var fallbackRes = parser.analyzeResume("Aarav\nEmail: a@example.com\nEducation: B.Tech\nSkills: Java, Spring Boot, Git", "Backend Engineer");
        assertThat(fallbackRes.analysisProvider()).isEqualTo("rule-based");
        assertThat(fallbackRes.extractedSkills()).extracting(ResumeParserService.ExtractedSkillDto::name).contains("Java", "Spring Boot");
    }

    @Test
    void assistantFeaturesUseDualAiAndPreserveCuratedResourcesAndScores() {
        AiProperties props = defaultProps("dual");
        GroqClient downGroq = new GroqClient(props, MAPPER, req -> stubResponse(req, 429, "limit"));
        GeminiClient gemini = new GeminiClient(props, MAPPER, req -> {
            String uri = req.uri().toString();
            assertThat(uri).contains("gemini-3.5-flash-lite:generateContent");
            String bodyText = req.bodyPublisher().map(Object::toString).orElse("");
            assertThat(bodyText).isNotNull();
            // Return generic JSON payload containing fields used across assistant features
            String payload = "{\"requiredSkills\":[\"Java\",\"Spring Boot\",\"Docker\"],\"optionalSkills\":[\"Kubernetes\"],"
                + "\"summary\":\"Backend role\",\"explanation\":\"Strong Java alignment with deterministic match score.\","
                + "\"actionTips\":[\"Build a containerized Spring Boot service.\"]}";
            String escaped = payload.replace("\"", "\\\"");
            return stubResponse(req, 200, "{\"modelVersion\":\"gemini-3.5-flash-lite\",\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"" + escaped + "\"}]}}]}");
        });

        DualAiOrchestrator orchestrator = new DualAiOrchestrator(props, downGroq, gemini);
        ResumeParserService parser = new ResumeParserService(orchestrator);
        AiCareerAssistantService assistant = new AiCareerAssistantService(orchestrator, parser);
        MatchingService matching = new MatchingService(Mockito.mock(LearningResourceRepository.class));

        // 1. Job description analysis (drops unmentioned "Kubernetes", keeps grounded Java/Spring Boot)
        var jobAnalysis = assistant.analyzeJobDescription("Backend Engineer", "Need Java and Spring Boot experience.");
        assertThat(jobAnalysis.provider()).isEqualTo("gemini:gemini-3.5-flash-lite");
        assertThat(jobAnalysis.requiredSkills()).contains("Java", "Spring Boot");
        assertThat(jobAnalysis.optionalSkills()).doesNotContain("Kubernetes");

        // 2. Match explanation + preserved deterministic score
        StudentProfile sp = new StudentProfile();
        sp.setTechnicalSkills(List.of("Java", "Spring Boot"));
        sp.setDegree("B.S. Computer Science");
        Job job = new Job();
        job.setTitle("Backend Engineer");
        Company c = new Company();
        c.setName("ApexCloud");
        job.setCompany(c);
        MatchingService.JobMatchResult match = matching.computeJobMatch(sp, job);
        String explanation = assistant.enhanceJobMatchExplanation(sp, job, match);
        assertThat(explanation).contains("Strong Java alignment");

        // 3 & 4. Skill gap & personalized learning keep deterministic curated URLs intact
        var gap = matching.computeSkillGap(
            sp.getTechnicalSkills(),
            MatchingService.CAREER_TRACKS.get("Cloud & DevOps Engineer"),
            "Cloud & DevOps Engineer"
        );
        var gapInsight = assistant.explainSkillGap(sp, gap);
        var learnAdvice = assistant.personalizeLearningRecommendations(sp, gap);
        assertThat(gapInsight.provider()).isEqualTo("gemini:gemini-3.5-flash-lite");
        assertThat(learnAdvice.actionTips()).isNotEmpty();
        assertThat(gap.roadmap()).anyMatch(step -> "https://docs.docker.com/get-started/".equals(step.url()));
    }
}
