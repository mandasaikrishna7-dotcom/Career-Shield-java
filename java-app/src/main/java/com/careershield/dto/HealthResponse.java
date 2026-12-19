package com.careershield.dto;

import java.time.Instant;

/**
 * Response payload for the baseline health-check endpoint.
 */
public record HealthResponse(
    String status,
    String application,
    String phase,
    String javaVersion,
    Instant timestamp
) {
}
