package com.careershield.controller;

import com.careershield.service.SystemHealthService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Renders the baseline Thymeleaf landing view for Phase 2B verification.
 */
@Controller
public class HomeController {

    private final SystemHealthService systemHealthService;

    public HomeController(SystemHealthService systemHealthService) {
        this.systemHealthService = systemHealthService;
    }

    @GetMapping("/")
    public String home(Model model) {
        model.addAttribute("health", systemHealthService.getHealth());
        return "index";
    }
}
