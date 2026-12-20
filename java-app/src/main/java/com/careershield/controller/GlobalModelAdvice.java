package com.careershield.controller;

import com.careershield.entity.Notification;
import com.careershield.entity.User;
import com.careershield.repository.UserRepository;
import com.careershield.security.CareerShieldOidcUser;
import com.careershield.service.NotificationService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

@ControllerAdvice
public class GlobalModelAdvice {

    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public GlobalModelAdvice(UserRepository userRepository, NotificationService notificationService) {
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    @ModelAttribute("currentPath")
    public String currentPath(HttpServletRequest request) {
        return request != null ? request.getRequestURI() : "/";
    }

    @ModelAttribute(name = "currentUser", binding = false)
    public User currentUser(Authentication authentication) {
        if (authentication == null
            || !authentication.isAuthenticated()
            || authentication instanceof AnonymousAuthenticationToken) {
            return null;
        }
        if (authentication.getPrincipal() instanceof CareerShieldOidcUser oidc && oidc.isPendingOnboarding()) {
            return null;
        }
        return userRepository.findByEmailIgnoreCase(authentication.getName()).orElse(null);
    }

    @ModelAttribute("unreadNotifications")
    public List<Notification> unreadNotifications(Authentication authentication) {
        User user = currentUser(authentication);
        if (user == null) {
            return List.of();
        }
        return notificationService.getUnreadNotifications(user.getId());
    }

    @ModelAttribute("unreadCount")
    public int unreadCount(Authentication authentication) {
        return unreadNotifications(authentication).size();
    }
}
