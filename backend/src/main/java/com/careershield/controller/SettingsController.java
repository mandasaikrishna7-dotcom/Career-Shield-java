package com.careershield.controller;

import com.careershield.entity.RecruiterProfile;
import com.careershield.entity.StudentProfile;
import com.careershield.entity.User;
import com.careershield.entity.UserRole;
import com.careershield.repository.UserRepository;
import com.careershield.service.RecruiterService;
import com.careershield.service.StudentService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
public class SettingsController {

    private final StudentService studentService;
    private final RecruiterService recruiterService;
    private final UserRepository userRepository;

    public SettingsController(
        StudentService studentService,
        RecruiterService recruiterService,
        UserRepository userRepository
    ) {
        this.studentService = studentService;
        this.recruiterService = recruiterService;
        this.userRepository = userRepository;
    }

    @GetMapping({"/settings", "/student/settings", "/recruiter/settings", "/admin/settings"})
    public String settingsPage(@ModelAttribute(name = "currentUser", binding = false) User user, Model model) {
        if (user == null) {
            return "redirect:/login/student";
        }
        if (user.getRole() == UserRole.STUDENT) {
            StudentProfile profile = studentService.getOrCreateProfile(user);
            model.addAttribute("studentProfile", profile);
            model.addAttribute("technicalSkillsCsv", String.join(", ", profile.getTechnicalSkills()));
            model.addAttribute("softSkillsCsv", String.join(", ", profile.getSoftSkills()));
            model.addAttribute("certificationsCsv", String.join(", ", profile.getCertifications()));
        } else if (user.getRole() == UserRole.RECRUITER) {
            RecruiterProfile rp = recruiterService.getRecruiterProfile(user);
            model.addAttribute("recruiterProfile", rp);
        }
        return "settings";
    }

    @PostMapping("/settings/student")
    public String saveStudentSettings(
        @ModelAttribute(name = "currentUser", binding = false) User user,
        @RequestParam String fullName,
        @RequestParam(required = false) String headline,
        @RequestParam(required = false) String bio,
        @RequestParam(required = false) String phone,
        @RequestParam(required = false) String location,
        @RequestParam(required = false) String university,
        @RequestParam(required = false) String degree,
        @RequestParam(required = false) String major,
        @RequestParam(required = false) Integer graduationYear,
        @RequestParam(required = false) Double gpa,
        @RequestParam(required = false) String targetRole,
        @RequestParam(required = false) String technicalSkillsCsv,
        @RequestParam(required = false) String softSkillsCsv,
        @RequestParam(required = false) String certificationsCsv,
        @RequestParam(required = false) String githubUrl,
        @RequestParam(required = false) String linkedinUrl,
        @RequestParam(required = false) String portfolioUrl,
        RedirectAttributes redirectAttributes
    ) {
        studentService.updateSettings(
            user, fullName, headline, bio, phone, location, university, degree, major,
            graduationYear, gpa, targetRole, technicalSkillsCsv, softSkillsCsv,
            certificationsCsv, githubUrl, linkedinUrl, portfolioUrl
        );
        redirectAttributes.addFlashAttribute("successMessage", "Student profile settings saved.");
        return "redirect:/student/settings";
    }

    @PostMapping("/settings/recruiter")
    public String saveRecruiterSettings(
        @ModelAttribute(name = "currentUser", binding = false) User user,
        @RequestParam String fullName,
        @RequestParam String jobTitle,
        @RequestParam(required = false) String phone,
        @RequestParam(required = false) String linkedinUrl,
        @RequestParam String companyName,
        @RequestParam(required = false) String industry,
        @RequestParam(required = false) String location,
        @RequestParam(required = false) String size,
        @RequestParam(required = false) String description,
        @RequestParam(required = false) String website,
        RedirectAttributes redirectAttributes
    ) {
        recruiterService.updateRecruiterProfile(
            user, fullName, jobTitle, phone, linkedinUrl,
            companyName, industry, location, size, description, website
        );
        redirectAttributes.addFlashAttribute("successMessage", "Recruiter & company settings saved.");
        return "redirect:/recruiter/settings";
    }

    @PostMapping("/settings/admin")
    public String saveAdminSettings(
        @ModelAttribute(name = "currentUser", binding = false) User user,
        @RequestParam String fullName,
        RedirectAttributes redirectAttributes
    ) {
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
            userRepository.save(user);
        }
        redirectAttributes.addFlashAttribute("successMessage", "Administrator display name updated.");
        return "redirect:/admin/settings";
    }
}
