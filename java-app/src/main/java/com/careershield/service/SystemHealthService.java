package com.careershield.service;

import com.careershield.dto.HealthResponse;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Provides runtime status details for the Phase 2B Spring Boot scaffold.
 */
@Service
public class SystemHealthService {

    private final String applicationName;

    public SystemHealthService(@Value("${spring.application.name:career-shield}") String applicationName) {
        this.applicationName = applicationName;
    }

    public HealthResponse getHealth() {
        return new HealthResponse(
            "UP",
            applicationName,
            "Phase 2B Migration Scaffold",
            System.getProperty("java.version"),
            Instant.now()
        );
    }
}
