package com.careershield.controller;

import com.careershield.entity.User;
import com.careershield.entity.UserRole;
import com.careershield.service.MaintenanceModeService;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;

@Controller
public class MaintenanceController {

    private final MaintenanceModeService maintenanceModeService;

    public MaintenanceController(MaintenanceModeService maintenanceModeService) {
        this.maintenanceModeService = maintenanceModeService;
    }

    @GetMapping("/maintenance")
    public String maintenancePage(@ModelAttribute(name = "currentUser", binding = false) User user) {
        if (user != null && user.getRole() == UserRole.ADMIN) {
            return "redirect:/admin/dashboard";
        }
        if (!maintenanceModeService.isMaintenanceModeEnabled()) {
            if (user != null) {
                return user.getRole() == UserRole.RECRUITER
                    ? "redirect:/recruiter/dashboard"
                    : "redirect:/student/dashboard";
            }
            return "redirect:/login";
        }
        return "maintenance";
    }
}
