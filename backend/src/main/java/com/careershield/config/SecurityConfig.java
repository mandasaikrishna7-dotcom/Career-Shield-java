package com.careershield.config;

import com.careershield.security.CareerShieldOidcUser;
import com.careershield.security.PendingOAuthUser;
import com.careershield.service.CustomOidcUserService;
import com.careershield.service.CustomUserDetailsService;
import com.careershield.service.MaintenanceModeService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfException;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final Set<String> SAFE_OAUTH_ERROR_CODES = Set.of(
        "unverified_email", "account_conflict", "account_disabled", "access_denied", "missing_claims", "invalid_user"
    );

    private final CustomUserDetailsService userDetailsService;
    private final CustomOidcUserService customOidcUserService;
    private final MaintenanceModeService maintenanceModeService;
    private final MaintenanceModeFilter maintenanceModeFilter;

    public SecurityConfig(
        CustomUserDetailsService userDetailsService,
        CustomOidcUserService customOidcUserService,
        MaintenanceModeService maintenanceModeService,
        MaintenanceModeFilter maintenanceModeFilter
    ) {
        this.userDetailsService = userDetailsService;
        this.customOidcUserService = customOidcUserService;
        this.maintenanceModeService = maintenanceModeService;
        this.maintenanceModeFilter = maintenanceModeFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public AuthenticationSuccessHandler roleRedirectSuccessHandler() {
        return (HttpServletRequest request, HttpServletResponse response, Authentication authentication) -> {
            String target = "/student/dashboard";
            boolean isAdmin = false;
            for (GrantedAuthority auth : authentication.getAuthorities()) {
                String role = auth.getAuthority();
                if ("ROLE_ADMIN".equals(role)) {
                    target = "/admin/dashboard";
                    isAdmin = true;
                    break;
                }
                if ("ROLE_RECRUITER".equals(role)) {
                    target = "/recruiter/dashboard";
                    break;
                }
            }
            if (!isAdmin && maintenanceModeService.isMaintenanceModeEnabled()) {
                target = "/maintenance";
            }
            response.sendRedirect(request.getContextPath() + target);
        };
    }

    @Bean
    public AuthenticationFailureHandler portalFailureHandler() {
        return (HttpServletRequest request, HttpServletResponse response, org.springframework.security.core.AuthenticationException exception) -> {
            String portal = request.getParameter("portal");
            String safePath = switch (portal == null ? "" : portal.trim()) {
                case "/login/student", "/login/recruiter", "/login/admin", "/login" -> portal.trim();
                default -> "/login";
            };
            response.sendRedirect(request.getContextPath() + safePath + "?error=true");
        };
    }

    @Bean
    public AuthenticationSuccessHandler oauthSuccessHandler() {
        return (HttpServletRequest request, HttpServletResponse response, Authentication authentication) -> {
            if (authentication.getPrincipal() instanceof CareerShieldOidcUser oidc && oidc.isPendingOnboarding()) {
                request.getSession(true).setAttribute(
                    PendingOAuthUser.SESSION_ATTR,
                    new PendingOAuthUser(oidc.getSubject(), oidc.getNormalizedEmail(), oidc.getDisplayName())
                );
                response.sendRedirect(request.getContextPath() + "/oauth2/complete-registration");
                return;
            }
            var session = request.getSession(false);
            if (session != null) {
                session.removeAttribute(PendingOAuthUser.SESSION_ATTR);
            }
            roleRedirectSuccessHandler().onAuthenticationSuccess(request, response, authentication);
        };
    }

    @Bean
    public AuthenticationFailureHandler oauthFailureHandler() {
        return (HttpServletRequest request, HttpServletResponse response, org.springframework.security.core.AuthenticationException exception) -> {
            String code = "oauth_error";
            if (exception instanceof OAuth2AuthenticationException oae && oae.getError() != null) {
                String raw = oae.getError().getErrorCode();
                if (raw != null && SAFE_OAUTH_ERROR_CODES.contains(raw)) {
                    code = raw;
                }
            }
            response.sendRedirect(request.getContextPath() + "/login?oauthError=" + code);
        };
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .userDetailsService(userDetailsService)
            .securityContext(sc -> sc.securityContextRepository(securityContextRepository()))
            .sessionManagement(sm -> sm.sessionFixation().changeSessionId())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(
                    "/", "/403", "/error", "/maintenance", "/login", "/login/**", "/register/**",
                    "/oauth2/authorization/**", "/login/oauth2/**",
                    "/css/**", "/js/**", "/images/**", "/favicon.ico"
                ).permitAll()
                .requestMatchers("/oauth2/complete-registration").hasRole("OAUTH_PENDING")
                .requestMatchers("/student/**").hasRole("STUDENT")
                .requestMatchers("/recruiter/**").hasRole("RECRUITER")
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .requestMatchers("/settings/**", "/api/notifications/**").hasAnyRole("STUDENT", "RECRUITER", "ADMIN")
                .anyRequest().authenticated()
            )
            .formLogin(form -> form
                .loginPage("/login")
                .loginProcessingUrl("/login")
                .usernameParameter("email")
                .passwordParameter("password")
                .successHandler(roleRedirectSuccessHandler())
                .failureHandler(portalFailureHandler())
                .permitAll()
            )
            .oauth2Login(oauth2 -> oauth2
                .loginPage("/login")
                .userInfoEndpoint(userInfo -> userInfo.oidcUserService(customOidcUserService))
                .successHandler(oauthSuccessHandler())
                .failureHandler(oauthFailureHandler())
            )
            .logout(logout -> logout
                .logoutUrl("/logout")
                .logoutSuccessUrl("/login?logout=true")
                .invalidateHttpSession(true)
                .deleteCookies("JSESSIONID")
                .permitAll()
            )
            .exceptionHandling(ex -> ex
                .accessDeniedHandler((request, response, accessDeniedException) -> {
                    if (accessDeniedException instanceof CsrfException) {
                        response.sendError(HttpServletResponse.SC_FORBIDDEN, "Invalid or missing CSRF token.");
                        return;
                    }
                    redirectForbidden(request, response);
                })
            )
            .addFilterAfter(maintenanceModeFilter, AuthorizationFilter.class);

        return http.build();
    }

    private void redirectForbidden(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String uri = request.getRequestURI();
        String required = uri.startsWith("/admin") ? "ADMIN" : uri.startsWith("/recruiter") ? "RECRUITER" : "STUDENT";
        response.sendRedirect(request.getContextPath() + "/403?required=" + required);
    }
}
