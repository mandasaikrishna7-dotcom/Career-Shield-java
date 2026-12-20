package com.careershield.ai;

import com.careershield.config.AiProperties;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class DualAiOrchestrator {

    private static final Logger log = LoggerFactory.getLogger(DualAiOrchestrator.class);

    private final AiProperties aiProperties;
    private final GroqClient groqClient;
    private final GeminiClient geminiClient;

    public DualAiOrchestrator(AiProperties aiProperties, GroqClient groqClient, GeminiClient geminiClient) {
        this.aiProperties = aiProperties;
        this.groqClient = groqClient;
        this.geminiClient = geminiClient;
    }

    public Optional<LlmJsonResult> executeJson(
        String taskName,
        String systemPrompt,
        String userPrompt,
        Map<String, Object> openAiJsonSchema,
        Map<String, Object> geminiResponseSchema
    ) {
        List<AiClient> chain = resolveProviderChain();
        if (chain.isEmpty()) {
            return Optional.empty();
        }

        for (AiClient client : chain) {
            if (!client.isConfigured()) {
                log.debug("Skipping {} for task '{}' because API key is not configured.", client.providerName(), taskName);
                continue;
            }
            try {
                LlmJsonResult result = client.generateStructuredJson(
                    systemPrompt,
                    userPrompt,
                    openAiJsonSchema,
                    geminiResponseSchema
                );
                return Optional.of(result);
            } catch (AiProviderException ex) {
                log.warn(
                    "AI provider '{}' failed on task '{}' [type={}, status={}]; attempting next fallback.",
                    client.providerName(), taskName, ex.getErrorType(), ex.getStatusCode()
                );
            } catch (Exception ex) {
                log.warn(
                    "AI provider '{}' failed unexpectedly on task '{}' [{}]; attempting next fallback.",
                    client.providerName(), taskName, ex.getClass().getSimpleName()
                );
            }
        }
        return Optional.empty();
    }

    List<AiClient> resolveProviderChain() {
        String mode = aiProperties.getProvider() == null
            ? "dual"
            : aiProperties.getProvider().trim().toLowerCase(Locale.ROOT);

        List<AiClient> chain = new ArrayList<>(2);
        switch (mode) {
            case "groq" -> chain.add(groqClient);
            case "gemini" -> chain.add(geminiClient);
            case "dual" -> {
                chain.add(groqClient);
                chain.add(geminiClient);
            }
            default -> {
                // "rule-based" or disabled mode -> return empty chain
            }
        }
        return chain;
    }
}
