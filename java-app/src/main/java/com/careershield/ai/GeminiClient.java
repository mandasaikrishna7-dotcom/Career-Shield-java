package com.careershield.ai;

import com.careershield.config.AiProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
public class GeminiClient implements AiClient {

    private static final String DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
    private static final String DEFAULT_MODEL = "gemini-3.5-flash-lite";

    private final AiProperties aiProperties;
    private final ObjectMapper objectMapper;
    private final AiTransport transport;

    @Autowired
    public GeminiClient(AiProperties aiProperties, ObjectMapper objectMapper) {
        this(aiProperties, objectMapper, defaultTransport(aiProperties));
    }

    private static AiTransport defaultTransport(AiProperties aiProperties) {
        HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(Math.max(1, aiProperties.getConnectTimeoutSeconds())))
            .build();
        return req -> client.send(req, HttpResponse.BodyHandlers.ofString());
    }

    public GeminiClient(AiProperties aiProperties, ObjectMapper objectMapper, AiTransport transport) {
        this.aiProperties = aiProperties;
        this.objectMapper = objectMapper;
        this.transport = transport;
    }

    @Override
    public String providerName() {
        return "gemini";
    }

    @Override
    public boolean isConfigured() {
        AiProperties.ProviderConfig cfg = aiProperties.getGemini();
        return cfg != null && cfg.getApiKey() != null && !cfg.getApiKey().isBlank();
    }

    @Override
    public LlmJsonResult generateStructuredJson(
        String systemPrompt,
        String userPrompt,
        Map<String, Object> openAiJsonSchema,
        Map<String, Object> geminiResponseSchema
    ) {
        AiProperties.ProviderConfig cfg = aiProperties.getGemini();
        String apiKey = cfg != null && cfg.getApiKey() != null ? cfg.getApiKey().trim() : "";
        if (apiKey.isEmpty()) {
            throw new AiProviderException("gemini", 0, AiProviderException.ErrorType.AUTH_ERROR, "Gemini API key is missing.");
        }

        String model = (cfg.getModel() == null || cfg.getModel().isBlank()) ? DEFAULT_MODEL : cfg.getModel().trim();
        String baseUrl = (cfg.getBaseUrl() == null || cfg.getBaseUrl().isBlank())
            ? DEFAULT_BASE_URL
            : cfg.getBaseUrl().trim().replaceAll("/+$", "");

        try {
            Map<String, Object> generationConfig = new LinkedHashMap<>();
            generationConfig.put("temperature", 0.2);
            generationConfig.put("responseMimeType", "application/json");
            if (geminiResponseSchema != null && !geminiResponseSchema.isEmpty()) {
                generationConfig.put("responseSchema", geminiResponseSchema);
            }

            Map<String, Object> body = new LinkedHashMap<>();
            if (systemPrompt != null && !systemPrompt.isBlank()) {
                body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))));
            }
            body.put("contents", List.of(
                Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))
            ));
            body.put("generationConfig", generationConfig);

            URI endpoint = URI.create(baseUrl + "/models/" + model + ":generateContent");
            HttpRequest request = HttpRequest.newBuilder()
                .uri(endpoint)
                .timeout(Duration.ofSeconds(Math.max(1, aiProperties.getRequestTimeoutSeconds())))
                .header("x-goog-api-key", apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

            HttpResponse<String> response = transport.send(request);
            int status = response.statusCode();
            if (status < 200 || status >= 300) {
                throw mapHttpError(status, response.body(), apiKey);
            }

            JsonNode root = objectMapper.readTree(response.body());
            String content = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
            String cleaned = GroqClient.stripCodeFences(content);
            if (cleaned.isBlank()) {
                throw new AiProviderException("gemini", status, AiProviderException.ErrorType.MODEL_ERROR, "Empty JSON content from Gemini.");
            }
            JsonNode jsonPayload = objectMapper.readTree(cleaned);
            if (!jsonPayload.isObject()) {
                throw new AiProviderException("gemini", status, AiProviderException.ErrorType.MODEL_ERROR, "Gemini returned non-object JSON.");
            }
            String usedModel = root.path("modelVersion").asText(model);
            return new LlmJsonResult("gemini", usedModel, jsonPayload);
        } catch (AiProviderException ex) {
            throw ex;
        } catch (IOException | InterruptedException ex) {
            if (ex instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            throw new AiProviderException(
                "gemini",
                0,
                AiProviderException.ErrorType.NETWORK_ERROR,
                "Gemini request failed: " + AiProviderException.sanitize(ex.getMessage(), apiKey),
                ex
            );
        } catch (Exception ex) {
            throw new AiProviderException(
                "gemini",
                0,
                AiProviderException.ErrorType.MODEL_ERROR,
                "Gemini response parsing failed: " + AiProviderException.sanitize(ex.getMessage(), apiKey),
                ex
            );
        }
    }

    private AiProviderException mapHttpError(int status, String body, String apiKey) {
        String rawBody = body == null ? "" : body;
        AiProviderException.ErrorType type;
        if (status == 401 || status == 403 || (status == 400 && rawBody.toLowerCase().contains("api_key"))) {
            type = AiProviderException.ErrorType.AUTH_ERROR;
        } else if (status == 429) {
            type = AiProviderException.ErrorType.RATE_LIMIT;
        } else if (status >= 500) {
            type = AiProviderException.ErrorType.SERVER_ERROR;
        } else {
            type = AiProviderException.ErrorType.MODEL_ERROR;
        }
        String snippet = AiProviderException.sanitize(rawBody.substring(0, Math.min(200, rawBody.length())), apiKey);
        return new AiProviderException("gemini", status, type, "Gemini HTTP " + status + (snippet.isBlank() ? "" : ": " + snippet));
    }
}
