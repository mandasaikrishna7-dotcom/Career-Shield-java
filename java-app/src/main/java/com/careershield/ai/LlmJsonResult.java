package com.careershield.ai;

import com.fasterxml.jackson.databind.JsonNode;

public record LlmJsonResult(
    String provider,
    String model,
    JsonNode payload
) {
    public String providerTag() {
        return provider + ":" + model;
    }
}
