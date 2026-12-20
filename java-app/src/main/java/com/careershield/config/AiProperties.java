package com.careershield.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "careershield.ai")
public class AiProperties {

    private String provider = "dual";
    private int connectTimeoutSeconds = 10;
    private int requestTimeoutSeconds = 20;
    private ProviderConfig groq = new ProviderConfig("openai/gpt-oss-20b", "https://api.groq.com/openai/v1");
    private ProviderConfig gemini = new ProviderConfig("gemini-3.5-flash-lite", "https://generativelanguage.googleapis.com/v1beta");

    public static class ProviderConfig {
        private String apiKey = "";
        private String model = "";
        private String baseUrl = "";

        public ProviderConfig() {}

        public ProviderConfig(String model, String baseUrl) {
            this.model = model;
            this.baseUrl = baseUrl;
        }

        public String getApiKey() { return apiKey; }
        public void setApiKey(String apiKey) { this.apiKey = apiKey; }
        public String getModel() { return model; }
        public void setModel(String model) { this.model = model; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) { this.baseUrl = baseUrl; }
    }

    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public int getConnectTimeoutSeconds() { return connectTimeoutSeconds; }
    public void setConnectTimeoutSeconds(int connectTimeoutSeconds) { this.connectTimeoutSeconds = connectTimeoutSeconds; }
    public int getRequestTimeoutSeconds() { return requestTimeoutSeconds; }
    public void setRequestTimeoutSeconds(int requestTimeoutSeconds) { this.requestTimeoutSeconds = requestTimeoutSeconds; }
    public ProviderConfig getGroq() { return groq; }
    public void setGroq(ProviderConfig groq) { this.groq = groq; }
    public ProviderConfig getGemini() { return gemini; }
    public void setGemini(ProviderConfig gemini) { this.gemini = gemini; }
}
