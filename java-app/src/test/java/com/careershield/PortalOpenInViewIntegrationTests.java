package com.careershield;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careershield.repository.ApplicationRepository;
import com.careershield.repository.RecruiterProfileRepository;
import com.careershield.repository.UserRepository;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Intentionally NOT @Transactional so Hibernate sessions close at service boundaries
 * exactly as in production (spring.jpa.open-in-view=false), catching any LazyInitializationException.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PortalOpenInViewIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RecruiterProfileRepository recruiterProfileRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Test
    void allStudentRecruiterAndAdminPagesRenderWithoutLazyInitializationErrors() throws Exception {
        var studentAuth = user("student@careershield.ai").roles("STUDENT");
        for (String path : new String[] {
            "/student/dashboard", "/student/resume", "/student/jobs",
            "/student/skill-gap", "/student/roadmap", "/student/saved-jobs",
            "/student/applications", "/student/settings"
        }) {
            mockMvc.perform(get(path).with(studentAuth))
                .andExpect(status().isOk())
                .andExpect(content().string(Matchers.containsString("STUDENT WORKSPACE")));
        }

        var recruiterAuth = user("recruiter@apexcloud.com").roles("RECRUITER");
        for (String path : new String[] {
            "/recruiter/dashboard", "/recruiter/jobs/new",
            "/recruiter/applicants", "/recruiter/settings"
        }) {
            mockMvc.perform(get(path).with(recruiterAuth))
                .andExpect(status().isOk())
                .andExpect(content().string(Matchers.containsString("RECRUITER WORKSPACE")));
        }

        var elenaUser = userRepository.findByEmailIgnoreCase("recruiter@apexcloud.com").orElseThrow();
        var elena = recruiterProfileRepository.findByUserId(elenaUser.getId()).orElseThrow();
        var apps = applicationRepository.findByJobRecruiterIdOrderByMatchScoreDescAppliedAtDesc(elena.getId());
        if (!apps.isEmpty()) {
            mockMvc.perform(get("/recruiter/applicants/{id}", apps.get(0).getId()).with(recruiterAuth))
                .andExpect(status().isOk())
                .andExpect(content().string(Matchers.containsString("CANDIDATE DOSSIER")));
        }

        var adminAuth = user("admin@careershield.ai").roles("ADMIN");
        for (String path : new String[] {
            "/admin/dashboard", "/admin/users", "/admin/jobs", "/admin/settings"
        }) {
            mockMvc.perform(get(path).with(adminAuth))
                .andExpect(status().isOk())
                .andExpect(content().string(Matchers.containsString("ADMIN WORKSPACE")));
        }
    }
}
