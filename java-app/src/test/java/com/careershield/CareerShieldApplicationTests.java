package com.careershield;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrlPattern;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careershield.entity.ApplicationStatus;
import com.careershield.entity.Job;
import com.careershield.entity.Notification;
import com.careershield.entity.User;
import com.careershield.entity.UserRole;
import com.careershield.repository.JobRepository;
import com.careershield.repository.NotificationRepository;
import com.careershield.repository.UserRepository;
import com.careershield.service.MatchingService;
import com.careershield.service.ResumeParserService;
import java.io.ByteArrayOutputStream;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CareerShieldApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private MatchingService matchingService;

    @Autowired
    private ResumeParserService resumeParserService;

    @Test
    void contextLoadsAndSeedsDemoData() {
        assertThat(userRepository.countByRole(UserRole.STUDENT)).isGreaterThanOrEqualTo(3);
        assertThat(userRepository.countByRole(UserRole.RECRUITER)).isGreaterThanOrEqualTo(2);
        assertThat(userRepository.countByRole(UserRole.ADMIN)).isGreaterThanOrEqualTo(1);
        assertThat(jobRepository.count()).isGreaterThanOrEqualTo(6);
    }

    @Test
    void landingAndAuthPagesRenderWithoutReactOrNode() throws Exception {
        mockMvc.perform(get("/"))
            .andExpect(status().isOk())
            .andExpect(content().string(org.hamcrest.Matchers.containsString("Career")))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("csIsoHeroVisual")))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("csIsoDesktopCards")))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("csIsoMobileStages")))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("Spring Boot 3.4 MVC")));

        for (String loginUrl : new String[] {"/login", "/login/student", "/login/recruiter", "/login/admin"}) {
            mockMvc.perform(get(loginUrl))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("_csrf")))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("/oauth2/authorization/google")))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("Seeded Demo Account"))))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("data-fill-demo"))))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("CareerShield@123"))));
        }
        mockMvc.perform(get("/login/student"))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("/register/student")));
        mockMvc.perform(get("/login/recruiter"))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("/register/recruiter")));
        mockMvc.perform(get("/register/student")).andExpect(status().isOk());
        mockMvc.perform(get("/register/recruiter")).andExpect(status().isOk());
    }

    @Test
    void authenticationCsrfInvalidCredentialsAndRoleRedirectsWork() throws Exception {
        // Missing CSRF token must be rejected
        mockMvc.perform(post("/login")
                .param("email", "student@careershield.ai")
                .param("password", "CareerShield@123"))
            .andExpect(status().isForbidden());

        // Invalid credentials from /login redirect back to /login?error=true
        mockMvc.perform(post("/login")
                .with(csrf())
                .param("portal", "/login")
                .param("email", "student@careershield.ai")
                .param("password", "WrongPassword"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/login?error=true"));

        // Invalid credentials from recruiter portal preserve portal URL
        mockMvc.perform(post("/login")
                .with(csrf())
                .param("portal", "/login/recruiter")
                .param("email", "recruiter@apexcloud.com")
                .param("password", "WrongPassword"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/login/recruiter?error=true"));

        // Valid logins redirect based on DB user role
        mockMvc.perform(post("/login")
                .with(csrf())
                .param("email", "student@careershield.ai")
                .param("password", "CareerShield@123"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/student/dashboard"));

        mockMvc.perform(post("/login")
                .with(csrf())
                .param("email", "recruiter@apexcloud.com")
                .param("password", "CareerShield@123"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/recruiter/dashboard"));

        mockMvc.perform(post("/login")
                .with(csrf())
                .param("email", "admin@careershield.ai")
                .param("password", "CareerShield@123"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/admin/dashboard"));

        // Logout redirects cleanly
        mockMvc.perform(post("/logout").with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/login?logout=true"));
    }

    @Test
    void roleBasedRoutingBlocksUnauthorizedAccessWith403Redirect() throws Exception {
        mockMvc.perform(get("/student/dashboard"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrlPattern("**/login"));

        mockMvc.perform(get("/recruiter/dashboard").with(user("student@careershield.ai").roles("STUDENT")))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/403?required=RECRUITER"));

        mockMvc.perform(get("/admin/dashboard").with(user("student@careershield.ai").roles("STUDENT")))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/403?required=ADMIN"));

        mockMvc.perform(get("/student/dashboard").with(user("recruiter@apexcloud.com").roles("RECRUITER")))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/403?required=STUDENT"));
    }

    @Test
    void studentDashboardAndAllModulesRenderAndSupportUpload() throws Exception {
        var studentAuth = user("student@careershield.ai").roles("STUDENT");

        mockMvc.perform(get("/student/dashboard").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/student/resume").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/student/jobs").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/student/skill-gap").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/student/roadmap").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/student/saved-jobs").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/student/applications").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/student/settings").with(studentAuth)).andExpect(status().isOk());

        byte[] pdfBytes = createSamplePdfBytes(
            "Aarav Sharma\nEmail: student@careershield.ai\nSkills: Java, Spring Boot, PostgreSQL, Docker, TypeScript, React, REST APIs\n" +
            "Education: B.S. Computer Science Stanford University\nExperience: Software Engineering Intern at CloudScale"
        );
        MockMultipartFile upload = new MockMultipartFile(
            "file", "synthetic_resume.pdf", "application/pdf", pdfBytes
        );

        mockMvc.perform(multipart("/student/resume")
                .file(upload)
                .param("targetRole", "Full Stack Developer")
                .with(studentAuth)
                .with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrlPattern("/student/resume?resumeId=*"));
    }

    @Test
    void recruiterCanPublishJobAndFilterApplicants() throws Exception {
        var recruiterAuth = user("recruiter@apexcloud.com").roles("RECRUITER");

        mockMvc.perform(get("/recruiter/dashboard").with(recruiterAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/recruiter/jobs/new").with(recruiterAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/recruiter/applicants").with(recruiterAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/recruiter/settings").with(recruiterAuth)).andExpect(status().isOk());

        mockMvc.perform(post("/recruiter/jobs/save")
                .with(recruiterAuth)
                .with(csrf())
                .param("title", "Junior Java Platform Engineer")
                .param("description", "Build Spring Boot MVC apps backed by MySQL 8 and Hibernate.")
                .param("location", "Remote")
                .param("workMode", "Remote")
                .param("employmentType", "Full-time")
                .param("experienceLevel", "Entry Level")
                .param("minEducation", "Bachelor's")
                .param("minExperienceYrs", "0")
                .param("requiredSkillsCsv", "Java, Spring Boot, MySQL")
                .param("optionalSkillsCsv", "Docker"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/recruiter/dashboard"));

        List<Job> jobs = jobRepository.findAll();
        assertThat(jobs).anyMatch(j -> "Junior Java Platform Engineer".equals(j.getTitle()));
    }

    @Test
    void adminModulesAndNotificationReadWorkCorrectly() throws Exception {
        var adminAuth = user("admin@careershield.ai").roles("ADMIN");

        mockMvc.perform(get("/admin/dashboard").with(adminAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/admin/users").with(adminAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/admin/jobs").with(adminAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/admin/settings").with(adminAuth)).andExpect(status().isOk());

        User student = userRepository.findByEmailIgnoreCase("student@careershield.ai").orElseThrow();
        List<Notification> unreadBefore = notificationRepository.findTop20ByUserIdAndReadFalseOrderByCreatedAtDesc(student.getId());
        assertThat(unreadBefore).isNotEmpty();

        String firstId = unreadBefore.get(0).getId();
        mockMvc.perform(post("/api/notifications/read")
                .param("id", firstId)
                .with(user("student@careershield.ai").roles("STUDENT"))
                .with(csrf()))
            .andExpect(status().isOk());

        List<Notification> unreadAfter = notificationRepository.findTop20ByUserIdAndReadFalseOrderByCreatedAtDesc(student.getId());
        assertThat(unreadAfter.size()).isEqualTo(unreadBefore.size() - 1);
    }

    @Test
    void deterministicParserDoesNotFabricateMissingSkills() {
        String sampleText = "Candidate Name\nEmail: test@example.com\nEducation: B.S. Computer Science\nSkills: Java, Spring Boot, Git\nExperience: Backend Intern";
        ResumeParserService.ParsedResumeResult parsed = resumeParserService.analyzeResume(sampleText, "Full Stack Developer");
        assertThat(parsed.analysisProvider()).isEqualTo("rule-based");
        assertThat(parsed.extractedSkills()).extracting(ResumeParserService.ExtractedSkillDto::name).contains("Java", "Spring Boot", "Git");
        assertThat(parsed.missingSkills()).contains("React", "Node.js", "TypeScript");
        assertThat(parsed.qualityScore()).isBetween(35, 100);
        assertThat(ApplicationStatus.APPLIED).isNotNull();
        assertThat(matchingService).isNotNull();
    }

    private byte[] createSamplePdfBytes(String text) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 11);
                cs.newLineAtOffset(50, 720);
                for (String line : text.split("\n")) {
                    cs.showText(line);
                    cs.newLineAtOffset(0, -16);
                }
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
