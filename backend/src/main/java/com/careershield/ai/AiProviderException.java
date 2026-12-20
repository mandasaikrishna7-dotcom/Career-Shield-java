package com.careershield.ai;

public class AiProviderException extends RuntimeException {

    public enum ErrorType {
        AUTH_ERROR,
        RATE_LIMIT,
        SERVER_ERROR,
        MODEL_ERROR,
        NETWORK_ERROR
    }

    private final String provider;
    private final int statusCode;
    private final ErrorType errorType;

    public AiProviderException(String provider, int statusCode, ErrorType errorType, String message) {
        super(message);
        this.provider = provider;
        this.statusCode = statusCode;
        this.errorType = errorType;
    }

    public AiProviderException(String provider, int statusCode, ErrorType errorType, String message, Throwable cause) {
        super(message, cause);
        this.provider = provider;
        this.statusCode = statusCode;
        this.errorType = errorType;
    }

    public String getProvider() { return provider; }
    public int getStatusCode() { return statusCode; }
    public ErrorType getErrorType() { return errorType; }

    public static String sanitize(String message, String secret) {
        if (message == null) return "";
        String out = message;
        if (secret != null && !secret.isBlank()) {
            out = out.replace(secret, "[REDACTED]");
        }
        return out.replaceAll("(?i)(bearer\\s+|x-goog-api-key:\\s*|key=)[A-Za-z0-9_\\-\\.]{8,}", "$1[REDACTED]");
    }
}
