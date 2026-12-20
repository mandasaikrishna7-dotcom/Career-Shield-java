package com.careershield.controller;

import com.careershield.entity.User;
import com.careershield.entity.UserRole;
import com.careershield.security.CareerShieldOidcUser;
import com.careershield.security.PendingOAuthUser;
import com.careershield.service.AuthService;
import com.careershield.service.MaintenanceModeService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
public class AuthController {

    private final AuthService authService;
    private final MaintenanceModeService maintenanceModeService;
    private final SecurityContextRepository securityContextRepository;

    public AuthController(
        AuthService authService,
        MaintenanceModeService maintenanceModeService,
        SecurityContextRepository securityContextRepository
    ) {
        this.authService = authService;
        this.maintenanceModeService = maintenanceModeService;
        this.securityContextRepository = securityContextRepository;
    }

    @GetMapping("/login")
    public String loginDefault(@RequestParam(required = false) String error,
                               @RequestParam(required = false) String oauthError,
                               @RequestParam(required = false) String registered,
                               @RequestParam(required = false) String logout,
                               Authentication authentication,
                               Model model) {
        return renderLoginPortal(
            authentication, model,
            "STUDENT", "/login",
            "Career Shield Sign In",
            "Sign in with your Student, Recruiter, or Admin credentials to open your dashboard.",
            "/register/student",
            error, oauthError, registered, logout
        );
    }

    @GetMapping("/login/student")
    public String loginStudent(@RequestParam(required = false) String error,
                               @RequestParam(required = false) String oauthError,
                               @RequestParam(required = false) String registered,
                               @RequestParam(required = false) String logout,
                               Authentication authentication,
                               Model model) {
        return renderLoginPortal(
            authentication, model,
            "STUDENT", "/login/student",
            "Student Portal Sign In",
            "Upload resumes, inspect AI skill compatibility, and apply to matched roles.",
            "/register/student",
            error, oauthError, registered, logout
        );
    }

    @GetMapping("/login/recruiter")
    public String loginRecruiter(@RequestParam(required = false) String error,
                                 @RequestParam(required = false) String oauthError,
                                 @RequestParam(required = false) String registered,
                                 @RequestParam(required = false) String logout,
                                 Authentication authentication,
                                 Model model) {
        return renderLoginPortal(
            authentication, model,
            "RECRUITER", "/login/recruiter",
            "Recruiter Portal Sign In",
            "Publish role specifications, inspect match rankings, and manage applicants.",
            "/register/recruiter",
            error, oauthError, registered, logout
        );
    }

    @GetMapping("/login/admin")
    public String loginAdmin(@RequestParam(required = false) String error,
                             @RequestParam(required = false) String oauthError,
                             @RequestParam(required = false) String logout,
                             Authentication authentication,
                             Model model) {
        return renderLoginPortal(
            authentication, model,
            "ADMIN", "/login/admin",
            "Admin Control Sign In",
            "Platform governance, user activation, job audits, and marketplace telemetry.",
            null,
            error, oauthError, null, logout
        );
    }

    private String renderLoginPortal(
        Authentication authentication,
        Model model,
        String portalRole,
        String portalPath,
        String portalTitle,
        String portalSubtitle,
        String registerPath,
        String error,
        String oauthError,
        String registered,
        String logout
    ) {
        if (isAuthenticated(authentication)) {
            return "redirect:" + dashboardPathFor(authentication);
        }
        model.addAttribute("portalRole", portalRole);
        model.addAttribute("portalPath", portalPath);
        model.addAttribute("portalTitle", portalTitle);
        model.addAttribute("portalSubtitle", portalSubtitle);
        model.addAttribute("registerPath", registerPath);
        model.addAttribute("error", error != null);
        model.addAttribute("oauthErrorMessage", mapOAuthErrorMessage(oauthError));
        model.addAttribute("registered", registered != null);
        model.addAttribute("loggedOut", logout != null);
        return "login";
    }

    private String mapOAuthErrorMessage(String oauthError) {
        if (oauthError == null || oauthError.isBlank()) {
            return null;
        }
        return switch (oauthError.trim()) {
            case "unverified_email" -> "Google account email is not verified. Only verified Google emails can sign in.";
            case "account_conflict" -> "This Google identity conflicts with an existing linked account. Sign in with your original method.";
            case "account_disabled" -> "This account has been suspended by an administrator.";
            case "access_denied" -> "Google sign-in was cancelled.";
            case "missing_claims", "invalid_user" -> "Google did not provide a valid verified email identity.";
            default -> "Google sign-in failed. Verify Google OAuth credentials or sign in with email and password.";
        };
    }

    @GetMapping("/oauth2/complete-registration")
    public String completeOAuthRegistrationForm(Authentication authentication, HttpSession session, Model model) {
        PendingOAuthUser pending = resolvePendingOAuthUser(authentication, session);
        if (pending == null) {
            return "redirect:/login?oauthError=oauth_error";
        }
        model.addAttribute("pendingEmail", pending.email());
        model.addAttribute("pendingName", pending.fullName());
        return "oauth-complete";
    }

    @PostMapping("/oauth2/complete-registration")
    public String completeOAuthRegistration(
        @RequestParam String role,
        @RequestParam(required = false) String university,
        @RequestParam(required = false) String degree,
        @RequestParam(required = false) String major,
        @RequestParam(required = false) Integer graduationYear,
        @RequestParam(required = false) String targetRole,
        @RequestParam(required = false) String jobTitle,
        @RequestParam(required = false) String companyName,
        @RequestParam(required = false) String industry,
        @RequestParam(required = false) String companyLocation,
        @RequestParam(required = false) String companyWebsite,
        Authentication authentication,
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    ) {
        HttpSession session = request.getSession(false);
        PendingOAuthUser pending = resolvePendingOAuthUser(authentication, session);
        if (pending == null) {
            return "redirect:/login?oauthError=oauth_error";
        }

        UserRole parsedRole;
        try {
            parsedRole = UserRole.valueOf(role == null ? "" : role.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            parsedRole = null;
        }

        try {
            User created = authService.completeGoogleRegistration(
                pending, parsedRole,
                university, degree, major, graduationYear, targetRole,
                jobTitle, companyName, industry, companyLocation, companyWebsite
            );

            if (session != null) {
                session.removeAttribute(PendingOAuthUser.SESSION_ATTR);
            }
            request.changeSessionId();

            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(new UsernamePasswordAuthenticationToken(
                created.getEmail(),
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + created.getRole().name()))
            ));
            SecurityContextHolder.setContext(context);
            securityContextRepository.saveContext(context, request, response);

            if (maintenanceModeService.isMaintenanceModeEnabled()) {
                return "redirect:/maintenance";
            }
            return created.getRole() == UserRole.RECRUITER
                ? "redirect:/recruiter/dashboard"
                : "redirect:/student/dashboard";
        } catch (IllegalArgumentException ex) {
            model.addAttribute("errorMessage", ex.getMessage());
            model.addAttribute("pendingEmail", pending.email());
            model.addAttribute("pendingName", pending.fullName());
            model.addAttribute("selectedRole", role);
            model.addAttribute("university", university);
            model.addAttribute("degree", degree);
            model.addAttribute("major", major);
            model.addAttribute("graduationYear", graduationYear);
            model.addAttribute("targetRole", targetRole);
            model.addAttribute("jobTitle", jobTitle);
            model.addAttribute("companyName", companyName);
            model.addAttribute("industry", industry);
            model.addAttribute("companyLocation", companyLocation);
            model.addAttribute("companyWebsite", companyWebsite);
            return "oauth-complete";
        }
    }

    private PendingOAuthUser resolvePendingOAuthUser(Authentication authentication, HttpSession session) {
        if (session != null && session.getAttribute(PendingOAuthUser.SESSION_ATTR) instanceof PendingOAuthUser pending) {
            return pending;
        }
        if (authentication != null && authentication.getPrincipal() instanceof CareerShieldOidcUser oidc && oidc.isPendingOnboarding()) {
            PendingOAuthUser derived = new PendingOAuthUser(oidc.getSubject(), oidc.getNormalizedEmail(), oidc.getDisplayName());
            if (session != null) {
                session.setAttribute(PendingOAuthUser.SESSION_ATTR, derived);
            }
            return derived;
        }
        return null;
    }

    @GetMapping("/register/student")
    public String registerStudentForm(Authentication authentication, Model model) {
        if (isAuthenticated(authentication)) {
            return "redirect:" + dashboardPathFor(authentication);
        }
        return "register-student";
    }

    @PostMapping("/register/student")
    public String registerStudent(
        @RequestParam String fullName,
        @RequestParam String email,
        @RequestParam String password,
        @RequestParam(required = false) String university,
        @RequestParam(required = false) String degree,
        @RequestParam(required = false) String major,
        @RequestParam(required = false) Integer graduationYear,
        @RequestParam(required = false) String targetRole,
        Model model,
        RedirectAttributes redirectAttributes
    ) {
        try {
            authService.registerStudent(fullName, email, password, university, degree, major, graduationYear, targetRole);
            redirectAttributes.addFlashAttribute("successMessage", "Student account created! Please sign in.");
            return "redirect:/login/student?registered=true";
        } catch (IllegalArgumentException ex) {
            model.addAttribute("errorMessage", ex.getMessage());
            model.addAttribute("fullName", fullName);
            model.addAttribute("email", email);
            model.addAttribute("university", university);
            model.addAttribute("degree", degree);
            model.addAttribute("major", major);
            model.addAttribute("graduationYear", graduationYear);
            model.addAttribute("targetRole", targetRole);
            return "register-student";
        }
    }

    @GetMapping("/register/recruiter")
    public String registerRecruiterForm(Authentication authentication) {
        if (isAuthenticated(authentication)) {
            return "redirect:" + dashboardPathFor(authentication);
        }
        return "register-recruiter";
    }

    @PostMapping("/register/recruiter")
    public String registerRecruiter(
        @RequestParam String fullName,
        @RequestParam String email,
        @RequestParam String password,
        @RequestParam String jobTitle,
        @RequestParam String companyName,
        @RequestParam(required = false) String industry,
        @RequestParam(required = false) String companyLocation,
        @RequestParam(required = false) String companyWebsite,
        Model model,
        RedirectAttributes redirectAttributes
    ) {
        try {
            authService.registerRecruiter(fullName, email, password, jobTitle, companyName, industry, companyLocation, companyWebsite);
            redirectAttributes.addFlashAttribute("successMessage", "Recruiter account created! Please sign in.");
            return "redirect:/login/recruiter?registered=true";
        } catch (IllegalArgumentException ex) {
            model.addAttribute("errorMessage", ex.getMessage());
            model.addAttribute("fullName", fullName);
            model.addAttribute("email", email);
            model.addAttribute("jobTitle", jobTitle);
            model.addAttribute("companyName", companyName);
            model.addAttribute("industry", industry);
            model.addAttribute("companyLocation", companyLocation);
            model.addAttribute("companyWebsite", companyWebsite);
            return "register-recruiter";
        }
    }

    @GetMapping("/403")
    public String forbidden(@RequestParam(required = false, defaultValue = "STUDENT") String required,
                            @ModelAttribute(name = "currentUser", binding = false) User currentUser,
                            Model model) {
        String myDashboard = "/";
        String currentRole = "GUEST";
        if (currentUser != null) {
            currentRole = currentUser.getRole().name();
            if (currentUser.getRole() == UserRole.ADMIN) {
                myDashboard = "/admin/dashboard";
            } else if (currentUser.getRole() == UserRole.RECRUITER) {
                myDashboard = "/recruiter/dashboard";
            } else {
                myDashboard = "/student/dashboard";
            }
        }
        model.addAttribute("requiredRole", required);
        model.addAttribute("currentRole", currentRole);
        model.addAttribute("myDashboard", myDashboard);
        return "403";
    }

    private boolean isAuthenticated(Authentication auth) {
        return auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken);
    }

    private String dashboardPathFor(Authentication auth) {
        for (GrantedAuthority ga : auth.getAuthorities()) {
            if ("ROLE_OAUTH_PENDING".equals(ga.getAuthority())) return "/oauth2/complete-registration";
            if ("ROLE_ADMIN".equals(ga.getAuthority())) return "/admin/dashboard";
            if ("ROLE_RECRUITER".equals(ga.getAuthority())) return "/recruiter/dashboard";
        }
        return "/student/dashboard";
    }
}
