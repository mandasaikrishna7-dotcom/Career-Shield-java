package com.careershield.service;

import com.careershield.entity.PlatformSettings;
import com.careershield.repository.PlatformSettingsRepository;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MaintenanceModeService {

    private final PlatformSettingsRepository platformSettingsRepository;

    public MaintenanceModeService(PlatformSettingsRepository platformSettingsRepository) {
        this.platformSettingsRepository = platformSettingsRepository;
    }

    @Transactional(readOnly = true)
    public boolean isMaintenanceModeEnabled() {
        return platformSettingsRepository.findById(PlatformSettings.SINGLETON_ID)
            .map(PlatformSettings::isMaintenanceMode)
            .orElse(false);
    }

    @Transactional
    public PlatformSettings getSettings() {
        return platformSettingsRepository.findById(PlatformSettings.SINGLETON_ID).orElseGet(() -> {
            PlatformSettings defaults = new PlatformSettings();
            defaults.setId(PlatformSettings.SINGLETON_ID);
            defaults.setMaintenanceMode(false);
            defaults.setUpdatedAt(Instant.now());
            return platformSettingsRepository.save(defaults);
        });
    }

    @Transactional
    public PlatformSettings setMaintenanceMode(boolean enabled, String adminEmail) {
        PlatformSettings settings = getSettings();
        settings.setMaintenanceMode(enabled);
        settings.setUpdatedBy(adminEmail);
        settings.setUpdatedAt(Instant.now());
        return platformSettingsRepository.save(settings);
    }
}
