package com.careershield.controller;

import com.careershield.entity.JobStatus;
import com.careershield.entity.User;
import com.careershield.service.AdminService;
import com.careershield.service.MaintenanceModeService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequestMapping("/admin")
public class AdminController {

    private final AdminService adminService;
    private final MaintenanceModeService maintenanceModeService;
    private final ObjectMapper objectMapper;

    public AdminController(
        AdminService adminService,
        MaintenanceModeService maintenanceModeService,
        ObjectMapper objectMapper
    ) {
        this.adminService = adminService;
        this.maintenanceModeService = maintenanceModeService;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/dashboard")
    public String dashboard(Model model) {
        AdminService.AdminOverview overview = adminService.getOverview();
        model.addAttribute("overview", overview);
        model.addAttribute("radarJson", buildDemandRadarJson(overview));
        model.addAttribute("maintenanceSettings", maintenanceModeService.getSettings());
        return "admin/dashboard";
    }

    @PostMapping("/maintenance")
    public String toggleMaintenance(@RequestParam boolean enabled,
                                    @RequestParam(defaultValue = "false") boolean confirmed,
                                    @ModelAttribute(name = "currentUser", binding = false) User admin,
                                    RedirectAttributes redirectAttributes) {
        if (enabled && !confirmed) {
            redirectAttributes.addFlashAttribute("errorMessage",
                "Confirmation required before enabling Maintenance Mode.");
            return "redirect:/admin/dashboard";
        }
        String actor = admin != null ? admin.getEmail() : "admin";
        maintenanceModeService.setMaintenanceMode(enabled, actor);
        redirectAttributes.addFlashAttribute("successMessage",
            enabled
                ? "Maintenance Mode ENABLED. Student and Recruiter portals are temporarily restricted."
                : "Maintenance Mode DISABLED. Student and Recruiter portals are back online.");
        return "redirect:/admin/dashboard";
    }

    @GetMapping("/users")
    public String usersPage(@RequestParam(required = false, defaultValue = "ALL") String role,
                            @RequestParam(required = false) String q,
                            Model model) {
        model.addAttribute("users", adminService.getUsers(role, q));
        model.addAttribute("selectedRole", role == null ? "ALL" : role.toUpperCase());
        model.addAttribute("q", q == null ? "" : q);
        return "admin/users";
    }

    @PostMapping("/users/{id}/toggle")
    public String toggleUser(@PathVariable String id, RedirectAttributes redirectAttributes) {
        try {
            adminService.toggleUserStatus(id);
            redirectAttributes.addFlashAttribute("successMessage", "User account status updated.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/admin/users";
    }

    @PostMapping("/users/{id}/delete")
    public String deleteUser(@PathVariable String id, RedirectAttributes redirectAttributes) {
        try {
            adminService.deleteUser(id);
            redirectAttributes.addFlashAttribute("successMessage", "User removed from platform.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/admin/users";
    }

    @GetMapping("/jobs")
    public String jobsPage(@RequestParam(required = false, defaultValue = "ALL") String status,
                           @RequestParam(required = false) String q,
                           Model model) {
        model.addAttribute("jobs", adminService.getJobs(status, q));
        model.addAttribute("statuses", JobStatus.values());
        model.addAttribute("selectedStatus", status == null ? "ALL" : status.toUpperCase());
        model.addAttribute("q", q == null ? "" : q);
        return "admin/jobs";
    }

    @PostMapping("/jobs/{id}/status")
    public String updateJobStatus(@PathVariable String id,
                                  @RequestParam JobStatus status,
                                  RedirectAttributes redirectAttributes) {
        try {
            adminService.updateJobStatus(id, status);
            redirectAttributes.addFlashAttribute("successMessage", "Job status changed to " + status.name() + ".");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/admin/jobs";
    }

    @PostMapping("/jobs/{id}/delete")
    public String deleteJob(@PathVariable String id, RedirectAttributes redirectAttributes) {
        try {
            adminService.deleteJob(id);
            redirectAttributes.addFlashAttribute("successMessage", "Job posting deleted.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/admin/jobs";
    }

    private String buildDemandRadarJson(AdminService.AdminOverview overview) {
        List<AdminService.SkillDemand> skills = overview.topDemandedSkills();
        long maxCount = skills.stream().mapToLong(AdminService.SkillDemand::count).max().orElse(1L);
        List<Map<String, Object>> axes = new ArrayList<>();
        for (AdminService.SkillDemand sd : skills) {
            int demandPct = (int) Math.min(100, Math.round((sd.count() * 100.0) / Math.max(1, maxCount)));
            axes.add(Map.of(
                "skill", sd.skill(),
                "yourLevel", demandPct,
                "targetLevel", 70
            ));
        }
        try {
            return objectMapper.writeValueAsString(axes);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }
}
