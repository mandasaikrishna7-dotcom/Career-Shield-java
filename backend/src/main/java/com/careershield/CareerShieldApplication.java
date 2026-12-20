package com.careershield;

import com.careershield.config.AiProperties;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(AiProperties.class)
public class CareerShieldApplication {

    public static void main(String[] args) {
        loadDotEnvIfPresent();
        SpringApplication.run(CareerShieldApplication.class, args);
    }

    private static void loadDotEnvIfPresent() {
        Path[] candidates = new Path[] {
            Path.of(".env"),
            Path.of("..", ".env"),
        };
        for (Path envPath : candidates) {
            if (!Files.isRegularFile(envPath)) {
                continue;
            }
            try {
                for (String raw : Files.readAllLines(envPath, StandardCharsets.UTF_8)) {
                    String line = raw.trim();
                    if (line.isEmpty() || line.startsWith("#") || !line.contains("=")) {
                        continue;
                    }
                    int eq = line.indexOf('=');
                    String key = line.substring(0, eq).trim();
                    String val = line.substring(eq + 1).trim();
                    if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
                        val = val.substring(1, val.length() - 1);
                    }
                    if (!key.isEmpty() && System.getenv(key) == null && System.getProperty(key) == null) {
                        System.setProperty(key, val);
                    }
                }
            } catch (IOException ignored) {
                // Skip unreadable optional .env file
            }
        }
    }
}
