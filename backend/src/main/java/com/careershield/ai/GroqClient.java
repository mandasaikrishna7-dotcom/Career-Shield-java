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
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
public class GroqClient implements AiClient {

    private static final String DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";
    private static final String DEFAULT_MODEL = "openai/gpt-oss-20b";

    private final AiProperties aiProperties;
    private final ObjectMapper objectMapper;
    private final AiTransport transport;

    @Autowired
    public GroqClient(AiProperties aiProperties, ObjectMapper objectMapper) {
        this(aiProperties, objectMapper, defaultTransport(aiProperties));
    }

    private static AiTransport defaultTransport(AiProperties aiProperties) {
        HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(Math.max(1, aiProperties.getConnectTimeoutSeconds())))
            .build();
        return req -> client.send(req, HttpResponse.BodyHandlers.ofString());
    }

    public GroqClient(AiProperties aiProperties, ObjectMapper objectMapper, AiTransport transport) {
        this.aiProperties = aiProperties;
        this.objectMapper = objectMapper;
        this.transport = transport;
    }

    @Override
    public String providerName() {
        return "groq";
    }

    @Override
    public boolean isConfigured() {
        AiProperties.ProviderConfig cfg = aiProperties.getGroq();
        return cfg != null && cfg.getApiKey() != null && !cfg.getApiKey().isBlank();
    }

    @Override
    public LlmJsonResult generateStructuredJson(
        String systemPrompt,
        String userPrompt,
        Map<String, Object> openAiJsonSchema,
        Map<String, Object> geminiResponseSchema
    ) {
        AiProperties.ProviderConfig cfg = aiProperties.getGroq();
        String apiKey = cfg != null && cfg.getApiKey() != null ? cfg.getApiKey().trim() : "";
        if (apiKey.isEmpty()) {
            throw new AiProviderException("groq", 0, AiProviderException.ErrorType.AUTH_ERROR, "Groq API key is missing.");
        }

        String model = (cfg.getModel() == null || cfg.getModel().isBlank()) ? DEFAULT_MODEL : cfg.getModel().trim();
        String baseUrl = (cfg.getBaseUrl() == null || cfg.getBaseUrl().isBlank())
            ? DEFAULT_BASE_URL
            : cfg.getBaseUrl().trim().replaceAll("/+$", "");

        try {
            Map<String, Object> body = new java.util.LinkedHashMap<>();
            body.put("model", model);
            body.put("temperature", 0.2);
            if (openAiJsonSchema != null && !openAiJsonSchema.isEmpty()) {
                body.put("response_format", Map.of("type", "json_schema", "json_schema", openAiJsonSchema));
            }
            body.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userPrompt)
            ));

            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/chat/completions"))
                .timeout(Duration.ofSeconds(Math.max(1, aiProperties.getRequestTimeoutSeconds())))
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

            HttpResponse<String> response = transport.send(request);
            int status = response.statusCode();
            if (status < 200 || status >= 300) {
                throw mapHttpError(status, response.body(), apiKey);
            }

            JsonNode root = objectMapper.readTree(response.body());
            String content = root.path("choices").path(0).path("message").path("content").asText("");
            String cleaned = stripCodeFences(content);
            if (cleaned.isBlank()) {
                throw new AiProviderException("groq", status, AiProviderException.ErrorType.MODEL_ERROR, "Empty JSON content from Groq.");
            }
            JsonNode jsonPayload = objectMapper.readTree(cleaned);
            if (!jsonPayload.isObject()) {
                throw new AiProviderException("groq", status, AiProviderException.ErrorType.MODEL_ERROR, "Groq returned non-object JSON.");
            }
            String usedModel = root.path("model").asText(model);
            return new LlmJsonResult("groq", usedModel, jsonPayload);
        } catch (AiProviderException ex) {
            throw ex;
        } catch (IOException | InterruptedException ex) {
            if (ex instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            throw new AiProviderException(
                "groq",
                0,
                AiProviderException.ErrorType.NETWORK_ERROR,
                "Groq request failed: " + AiProviderException.sanitize(ex.getMessage(), apiKey),
                ex
            );
        } catch (Exception ex) {
            throw new AiProviderException(
                "groq",
                0,
                AiProviderException.ErrorType.MODEL_ERROR,
                "Groq response parsing failed: " + AiProviderException.sanitize(ex.getMessage(), apiKey),
                ex
            );
        }
    }

    private AiProviderException mapHttpError(int status, String body, String apiKey) {
        AiProviderException.ErrorType type;
        if (status == 401 || status == 403) {
            type = AiProviderException.ErrorType.AUTH_ERROR;
        } else if (status == 429) {
            type = AiProviderException.ErrorType.RATE_LIMIT;
        } else if (status >= 500) {
            type = AiProviderException.ErrorType.SERVER_ERROR;
        } else {
            type = AiProviderException.ErrorType.MODEL_ERROR;
        }
        String snippet = AiProviderException.sanitize(body == null ? "" : body.substring(0, Math.min(200, body.length())), apiKey);
        return new AiProviderException("groq", status, type, "Groq HTTP " + status + (snippet.isBlank() ? "" : ": " + snippet));
    }

    static String stripCodeFences(String raw) {
        if (raw == null) return "";
        String t = raw.trim();
        if (t.startsWith("```")) {
            int firstNewline = t.indexOf('\n');
            if (firstNewline >= 0) {
                t = t.substring(firstNewline + 1);
            }
            if (t.endsWith("```")) {
                t = t.substring(0, t.length() - 3);
            }
        }
        return t.trim();
    }
}
