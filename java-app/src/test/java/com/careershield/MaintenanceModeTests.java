package com.careershield;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careershield.service.MaintenanceModeService;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:careershield_maint;MODE=MySQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE",
    "spring.jpa.hibernate.ddl-auto=update"
})
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class MaintenanceModeTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MaintenanceModeService maintenanceModeService;

    @Test
    @Order(1)
    void adminCannotEnableWithoutConfirmationAndCanEnableWithConfirmation() throws Exception {
        var adminAuth = user("admin@careershield.ai").roles("ADMIN");

        // Missing confirmation checkbox -> stays OFF
        mockMvc.perform(post("/admin/maintenance")
                .param("enabled", "true")
                .param("confirmed", "false")
                .with(adminAuth)
                .with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/admin/dashboard"));
        assertThat(maintenanceModeService.isMaintenanceModeEnabled()).isFalse();

        // Missing CSRF -> 403 Forbidden
        mockMvc.perform(post("/admin/maintenance")
                .param("enabled", "true")
                .param("confirmed", "true")
                .with(adminAuth))
            .andExpect(status().isForbidden());
        assertThat(maintenanceModeService.isMaintenanceModeEnabled()).isFalse();

        // Non-admin cannot toggle maintenance mode
        mockMvc.perform(post("/admin/maintenance")
                .param("enabled", "true")
                .param("confirmed", "true")
                .with(user("student@careershield.ai").roles("STUDENT"))
                .with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/403?required=ADMIN"));
        assertThat(maintenanceModeService.isMaintenanceModeEnabled()).isFalse();

        // Admin enables with explicit confirmation -> persists ON
        mockMvc.perform(post("/admin/maintenance")
                .param("enabled", "true")
                .param("confirmed", "true")
                .with(adminAuth)
                .with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/admin/dashboard"));
        assertThat(maintenanceModeService.isMaintenanceModeEnabled()).isTrue();
    }

    @Test
    @Order(2)
    @DirtiesContext(methodMode = DirtiesContext.MethodMode.BEFORE_METHOD)
    void maintenanceStatusPersistsAfterContextRecreationAndBlocksStudentAndRecruiterWhileAdminWorks() throws Exception {
        // Freshly recreated Spring ApplicationContext must still observe Maintenance Mode ON from DB
        assertThat(maintenanceModeService.isMaintenanceModeEnabled()).isTrue();

        var studentAuth = user("student@careershield.ai").roles("STUDENT");
        var recruiterAuth = user("recruiter@apexcloud.com").roles("RECRUITER");
        var adminAuth = user("admin@careershield.ai").roles("ADMIN");

        // Student cannot bypass through direct URLs or settings or API
        for (String path : new String[] {
            "/student/dashboard", "/student/resume", "/student/jobs",
            "/student/skill-gap", "/student/roadmap", "/student/saved-jobs",
            "/student/applications", "/student/settings", "/settings"
        }) {
            mockMvc.perform(get(path).with(studentAuth))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/maintenance"));
        }
        mockMvc.perform(get("/api/notifications").with(studentAuth))
            .andExpect(status().isServiceUnavailable());

        // Student logging in goes directly to /maintenance
        mockMvc.perform(post("/login")
                .with(csrf())
                .param("email", "student@careershield.ai")
                .param("password", "CareerShield@123"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/maintenance"));

        // Student sees dedicated maintenance page with required copy
        mockMvc.perform(get("/maintenance").with(studentAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString(
                "Career Shield is currently under maintenance. We are working to improve your experience. Please check back soon."
            )));

        // Recruiter cannot bypass through direct URLs or POST actions
        for (String path : new String[] {
            "/recruiter/dashboard", "/recruiter/jobs/new",
            "/recruiter/applicants", "/recruiter/settings", "/settings"
        }) {
            mockMvc.perform(get(path).with(recruiterAuth))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/maintenance"));
        }
        mockMvc.perform(get("/maintenance").with(recruiterAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("Career Shield is currently under maintenance.")));

        // Admin retains full dashboard, maintenance controls, and is never redirected to /maintenance
        mockMvc.perform(get("/admin/dashboard").with(adminAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("MAINTENANCE MODE: ON")));
        mockMvc.perform(get("/admin/users").with(adminAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/admin/jobs").with(adminAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/admin/settings").with(adminAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/maintenance").with(adminAuth))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/admin/dashboard"));

        // Logout & Login pages remain accessible
        mockMvc.perform(get("/login")).andExpect(status().isOk());
        mockMvc.perform(post("/logout").with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/login?logout=true"));
    }

    @Test
    @Order(3)
    void adminDisablesMaintenanceModeAndPortalsResumeNormalAccess() throws Exception {
        var adminAuth = user("admin@careershield.ai").roles("ADMIN");
        var studentAuth = user("student@careershield.ai").roles("STUDENT");
        var recruiterAuth = user("recruiter@apexcloud.com").roles("RECRUITER");

        mockMvc.perform(post("/admin/maintenance")
                .param("enabled", "false")
                .with(adminAuth)
                .with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/admin/dashboard"));

        assertThat(maintenanceModeService.isMaintenanceModeEnabled()).isFalse();

        mockMvc.perform(get("/student/dashboard").with(studentAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/recruiter/dashboard").with(recruiterAuth)).andExpect(status().isOk());
        mockMvc.perform(get("/maintenance").with(studentAuth))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/student/dashboard"));
    }
}
