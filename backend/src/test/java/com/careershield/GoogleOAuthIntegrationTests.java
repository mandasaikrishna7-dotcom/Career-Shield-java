package com.careershield;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careershield.entity.User;
import com.careershield.entity.UserRole;
import com.careershield.repository.UserRepository;
import com.careershield.security.CareerShieldOidcUser;
import com.careershield.security.PendingOAuthUser;
import com.careershield.service.CustomOidcUserService;
import com.careershield.service.MaintenanceModeService;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class GoogleOAuthIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ClientRegistrationRepository clientRegistrationRepository;

    @Autowired
    private CustomOidcUserService customOidcUserService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MaintenanceModeService maintenanceModeService;

    @Test
    void googleClientRegistrationAndLoginPageButtonWork() throws Exception {
        ClientRegistration google = clientRegistrationRepository.findByRegistrationId("google");
        assertThat(google).isNotNull();
        assertThat(google.getScopes()).containsExactlyInAnyOrder("openid", "profile", "email");
        assertThat(google.getRedirectUri()).isEqualTo("{baseUrl}/login/oauth2/code/{registrationId}");

        mockMvc.perform(get("/login"))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("/oauth2/authorization/google")))
            .andExpect(content().string(Matchers.containsString("Continue with Google")));

        mockMvc.perform(get("/login").param("oauthError", "unverified_email"))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("Only verified Google emails can sign in")));

        // Spring Security initiates real authorization redirect to Google Accounts
        var authResult = mockMvc.perform(get("/oauth2/authorization/google"))
            .andExpect(status().is3xxRedirection())
            .andExpect(header().string("Location", Matchers.allOf(
                Matchers.startsWith("https://accounts.google.com/o/oauth2/v2/auth?"),
                Matchers.containsString("scope=openid%20profile%20email"),
                Matchers.containsString("redirect_uri=http://localhost/login/oauth2/code/google")
            )))
            .andReturn();

        // Missing/tampered state triggers failure handler -> /login?oauthError=oauth_error
        mockMvc.perform(get("/login/oauth2/code/google").param("error", "access_denied"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/login?oauthError=oauth_error"));

        // Valid authorization session state + Google access_denied callback -> /login?oauthError=access_denied
        MockHttpSession oauthSession = (MockHttpSession) authResult.getRequest().getSession(false);
        String location = authResult.getResponse().getHeader("Location");
        String state = extractQueryParam(location, "state");
        mockMvc.perform(get("/login/oauth2/code/google")
                .session(oauthSession)
                .param("error", "access_denied")
                .param("state", state))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/login?oauthError=access_denied"));
    }

    @Test
    void existingUsersPreserveRolesAndPasswordLoginWhileRejectingUnverifiedOrConflictingGoogleLogins() throws Exception {
        // 1. Existing Student -> preserves STUDENT, binds sub, keeps email/password working
        OidcUser studentOidc = buildRawOidcUser("sub-student-1", "  STUDENT@CAREERSHIELD.AI ", true, "Aarav Sharma");
        CareerShieldOidcUser resolvedStudent = customOidcUserService.resolveOidcUser(studentOidc);
        assertThat(resolvedStudent.isPendingOnboarding()).isFalse();
        assertThat(resolvedStudent.getName()).isEqualTo("student@careershield.ai");
        assertThat(resolvedStudent.getResolvedRole()).isEqualTo(UserRole.STUDENT);
        assertThat(resolvedStudent.getAuthorities()).extracting(a -> a.getAuthority()).containsExactly("ROLE_STUDENT");

        // Email/password login still works for linked LOCAL_GOOGLE user
        mockMvc.perform(post("/login")
                .with(csrf())
                .param("email", "student@careershield.ai")
                .param("password", "CareerShield@123"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/student/dashboard"));

        // 2. Existing Admin -> preserves ADMIN
        OidcUser adminOidc = buildRawOidcUser("sub-admin-1", "admin@careershield.ai", true, "Admin");
        CareerShieldOidcUser resolvedAdmin = customOidcUserService.resolveOidcUser(adminOidc);
        assertThat(resolvedAdmin.isPendingOnboarding()).isFalse();
        assertThat(resolvedAdmin.getResolvedRole()).isEqualTo(UserRole.ADMIN);
        assertThat(resolvedAdmin.getAuthorities()).extracting(a -> a.getAuthority()).containsExactly("ROLE_ADMIN");

        // 3. Existing Recruiter -> preserves RECRUITER
        OidcUser recOidc = buildRawOidcUser("sub-rec-1", "recruiter@apexcloud.com", true, "Elena Vance");
        CareerShieldOidcUser resolvedRec = customOidcUserService.resolveOidcUser(recOidc);
        assertThat(resolvedRec.getResolvedRole()).isEqualTo(UserRole.RECRUITER);

        // 4. Conflicting Google sub for same email -> rejected
        OidcUser conflictingSub = buildRawOidcUser("sub-attacker-999", "student@careershield.ai", true, "Attacker");
        assertThatThrownBy(() -> customOidcUserService.resolveOidcUser(conflictingSub))
            .isInstanceOf(OAuth2AuthenticationException.class)
            .satisfies(ex -> assertThat(((OAuth2AuthenticationException) ex).getError().getErrorCode()).isEqualTo("account_conflict"));

        // 5. Unverified Google email -> rejected (even if email matches or is new)
        OidcUser unverified = buildRawOidcUser("sub-unverified-1", "newunverified@gmail.com", false, "Unverified");
        assertThatThrownBy(() -> customOidcUserService.resolveOidcUser(unverified))
            .isInstanceOf(OAuth2AuthenticationException.class)
            .satisfies(ex -> assertThat(((OAuth2AuthenticationException) ex).getError().getErrorCode()).isEqualTo("unverified_email"));
        assertThat(userRepository.findByEmailIgnoreCase("newunverified@gmail.com")).isEmpty();

        // 6. Suspended user -> rejected
        User ethan = userRepository.findByEmailIgnoreCase("ethan.nair@university.edu").orElseThrow();
        ethan.setActive(false);
        userRepository.save(ethan);
        OidcUser disabledOidc = buildRawOidcUser("sub-ethan-1", "ethan.nair@university.edu", true, "Ethan Nair");
        assertThatThrownBy(() -> customOidcUserService.resolveOidcUser(disabledOidc))
            .isInstanceOf(OAuth2AuthenticationException.class)
            .satisfies(ex -> assertThat(((OAuth2AuthenticationException) ex).getError().getErrorCode()).isEqualTo("account_disabled"));
    }

    @Test
    void firstTimeGoogleUserRequiresRoleChoiceBlocksAdminCreationAndRotatesSession() throws Exception {
        OidcUser rawNewUser = buildRawOidcUser("sub-new-google-42", "New.Student@Gmail.com", true, "New Google User");
        CareerShieldOidcUser pendingPrincipal = customOidcUserService.resolveOidcUser(rawNewUser);

        assertThat(pendingPrincipal.isPendingOnboarding()).isTrue();
        assertThat(pendingPrincipal.getName()).isEqualTo("new.student@gmail.com");
        assertThat(pendingPrincipal.getAuthorities()).extracting(a -> a.getAuthority()).containsExactly("ROLE_OAUTH_PENDING");
        assertThat(userRepository.findByEmailIgnoreCase("new.student@gmail.com")).isEmpty();

        var pendingAuth = new OAuth2AuthenticationToken(
            pendingPrincipal,
            pendingPrincipal.getAuthorities(),
            "google"
        );
        MockHttpSession session = new MockHttpSession();
        session.setAttribute(
            PendingOAuthUser.SESSION_ATTR,
            new PendingOAuthUser(pendingPrincipal.getSubject(), pendingPrincipal.getNormalizedEmail(), pendingPrincipal.getDisplayName())
        );

        // Pending OAuth user is blocked from portals, settings, and APIs until role selection completes
        mockMvc.perform(get("/student/dashboard").session(session).with(authentication(pendingAuth)))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/403?required=STUDENT"));
        mockMvc.perform(get("/settings").session(session).with(authentication(pendingAuth)))
            .andExpect(status().is3xxRedirection());
        mockMvc.perform(get("/api/notifications").session(session).with(authentication(pendingAuth)))
            .andExpect(status().is3xxRedirection());

        // Existing roles cannot hijack onboarding endpoint
        mockMvc.perform(get("/oauth2/complete-registration").with(user("student@careershield.ai").roles("STUDENT")))
            .andExpect(status().is3xxRedirection());

        // Pending user views onboarding form
        mockMvc.perform(get("/oauth2/complete-registration").session(session).with(authentication(pendingAuth)))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("new.student@gmail.com")));

        // Missing CSRF on onboarding POST is blocked
        mockMvc.perform(post("/oauth2/complete-registration")
                .session(session)
                .with(authentication(pendingAuth))
                .param("role", "STUDENT"))
            .andExpect(status().isForbidden());

        // Attempting to forge role=ADMIN is strictly rejected and never creates an Admin
        mockMvc.perform(post("/oauth2/complete-registration")
                .session(session)
                .with(authentication(pendingAuth))
                .with(csrf())
                .param("role", "ADMIN"))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("restricted to Student or Recruiter")));
        assertThat(userRepository.findByEmailIgnoreCase("new.student@gmail.com")).isEmpty();

        // Completing onboarding as STUDENT creates account with GOOGLE provider, rotates session, and redirects to Student Dashboard
        String originalSessionId = session.getId();
        mockMvc.perform(post("/oauth2/complete-registration")
                .session(session)
                .with(authentication(pendingAuth))
                .with(csrf())
                .param("role", "STUDENT")
                .param("university", "MIT")
                .param("degree", "B.S.")
                .param("major", "Computer Science")
                .param("targetRole", "Full Stack Developer"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/student/dashboard"));

        assertThat(session.getId()).isNotEqualTo(originalSessionId);
        assertThat(session.getAttribute(PendingOAuthUser.SESSION_ATTR)).isNull();

        User created = userRepository.findByEmailIgnoreCase("new.student@gmail.com").orElseThrow();
        assertThat(created.getRole()).isEqualTo(UserRole.STUDENT);
        assertThat(created.getAuthProvider()).isEqualTo("GOOGLE");
        assertThat(created.getProviderSubject()).isEqualTo("sub-new-google-42");
        assertThat(maintenanceModeService.isMaintenanceModeEnabled()).isFalse();
    }

    @Test
    void firstTimeGoogleRecruiterOnboardingRespectsMaintenanceMode() throws Exception {
        OidcUser rawNewRecruiter = buildRawOidcUser("sub-new-rec-77", "recruiter.new@techcorp.io", true, "Jordan Lee");
        CareerShieldOidcUser pendingPrincipal = customOidcUserService.resolveOidcUser(rawNewRecruiter);
        var pendingAuth = new OAuth2AuthenticationToken(
            pendingPrincipal,
            List.of(new SimpleGrantedAuthority("ROLE_OAUTH_PENDING")),
            "google"
        );
        MockHttpSession session = new MockHttpSession();
        session.setAttribute(
            PendingOAuthUser.SESSION_ATTR,
            new PendingOAuthUser(pendingPrincipal.getSubject(), pendingPrincipal.getNormalizedEmail(), pendingPrincipal.getDisplayName())
        );

        maintenanceModeService.setMaintenanceMode(true, "admin@careershield.ai");
        try {
            mockMvc.perform(post("/oauth2/complete-registration")
                    .session(session)
                    .with(authentication(pendingAuth))
                    .with(csrf())
                    .param("role", "RECRUITER")
                    .param("jobTitle", "Talent Partner")
                    .param("companyName", "TechCorp Labs"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/maintenance"));

            User created = userRepository.findByEmailIgnoreCase("recruiter.new@techcorp.io").orElseThrow();
            assertThat(created.getRole()).isEqualTo(UserRole.RECRUITER);
            assertThat(created.getAuthProvider()).isEqualTo("GOOGLE");
        } finally {
            maintenanceModeService.setMaintenanceMode(false, "admin@careershield.ai");
        }
    }

    private OidcUser buildRawOidcUser(String sub, String email, boolean emailVerified, String name) {
        Map<String, Object> claims = Map.of(
            "sub", sub,
            "email", email,
            "email_verified", emailVerified,
            "name", name
        );
        OidcIdToken idToken = new OidcIdToken(
            "mock-id-token-" + sub,
            Instant.now(),
            Instant.now().plusSeconds(300),
            claims
        );
        return new DefaultOidcUser(
            List.of(new SimpleGrantedAuthority("OIDC_USER")),
            idToken,
            "sub"
        );
    }

    private String extractQueryParam(String url, String key) {
        String query = URI.create(url).getRawQuery();
        if (query == null) return "";
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && pair.substring(0, eq).equals(key)) {
                return URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
            }
        }
        return "";
    }
}
