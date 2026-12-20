package com.careershield.config;

import com.careershield.service.MaintenanceModeService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class MaintenanceModeFilter extends OncePerRequestFilter {

    private final MaintenanceModeService maintenanceModeService;

    public MaintenanceModeFilter(MaintenanceModeService maintenanceModeService) {
        this.maintenanceModeService = maintenanceModeService;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        String path = extractApplicationPath(request);
        if (isAlwaysAllowedPath(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            filterChain.doFilter(request, response);
            return;
        }

        boolean isAdmin = false;
        for (GrantedAuthority ga : auth.getAuthorities()) {
            if ("ROLE_ADMIN".equals(ga.getAuthority())) {
                isAdmin = true;
                break;
            }
        }
        if (isAdmin) {
            filterChain.doFilter(request, response);
            return;
        }

        if (maintenanceModeService.isMaintenanceModeEnabled()) {
            boolean isApiRequest = path.startsWith("/api/")
                || "XMLHttpRequest".equalsIgnoreCase(request.getHeader("X-Requested-With"));
            if (isApiRequest) {
                response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
                response.setContentType("application/json");
                response.getWriter().write("{\"maintenance\":true,\"message\":\"Career Shield is currently under maintenance.\"}");
                return;
            }
            response.sendRedirect(request.getContextPath() + "/maintenance");
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String extractApplicationPath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String ctx = request.getContextPath();
        if (ctx != null && !ctx.isEmpty() && uri.startsWith(ctx)) {
            return uri.substring(ctx.length());
        }
        return uri;
    }

    private boolean isAlwaysAllowedPath(String path) {
        return path.equals("/")
            || path.equals("/maintenance")
            || path.equals("/403")
            || path.equals("/error")
            || path.equals("/logout")
            || path.equals("/favicon.ico")
            || path.equals("/login")
            || path.startsWith("/login/")
            || path.startsWith("/oauth2/")
            || path.startsWith("/register/")
            || path.startsWith("/admin/")
            || path.equals("/admin")
            || path.startsWith("/css/")
            || path.startsWith("/js/")
            || path.startsWith("/images/");
    }
}
