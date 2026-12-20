package com.careershield.ai;

import java.util.Map;

public interface AiClient {
    String providerName();
    boolean isConfigured();
    LlmJsonResult generateStructuredJson(
        String systemPrompt,
        String userPrompt,
        Map<String, Object> openAiJsonSchema,
        Map<String, Object> geminiResponseSchema
    );
}
