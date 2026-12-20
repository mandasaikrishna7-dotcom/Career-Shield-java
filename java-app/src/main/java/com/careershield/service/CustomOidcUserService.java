package com.careershield.service;

import com.careershield.entity.User;
import com.careershield.repository.UserRepository;
import com.careershield.security.CareerShieldOidcUser;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustomOidcUserService extends OidcUserService {

    private final UserRepository userRepository;

    public CustomOidcUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public OidcUser loadUser(OidcUserRequest userRequest) throws OAuth2AuthenticationException {
        OidcUser oidcUser = super.loadUser(userRequest);
        return resolveOidcUser(oidcUser);
    }

    @Transactional
    public CareerShieldOidcUser resolveOidcUser(OidcUser oidcUser) throws OAuth2AuthenticationException {
        if (oidcUser == null) {
            throw oauthError("invalid_user", "Google did not return a valid identity.");
        }

        String rawEmail = oidcUser.getEmail();
        String subject = oidcUser.getSubject();
        if (rawEmail == null || rawEmail.isBlank() || subject == null || subject.isBlank()) {
            throw oauthError("missing_claims", "Google account email or subject identifier is missing.");
        }
        if (!isEmailVerified(oidcUser)) {
            throw oauthError("unverified_email", "Only verified Google email addresses may sign in.");
        }

        String normalizedEmail = rawEmail.trim().toLowerCase(Locale.ROOT);
        String displayName = resolveDisplayName(oidcUser, normalizedEmail);

        Optional<User> bySubject = userRepository.findByProviderSubject(subject);
        if (bySubject.isPresent()) {
            User existing = bySubject.get();
            if (!existing.isActive()) {
                throw oauthError("account_disabled", "This account has been suspended by an administrator.");
            }
            if (!existing.getEmail().equalsIgnoreCase(normalizedEmail)) {
                throw oauthError("account_conflict", "Google subject does not match the registered account email.");
            }
            return authenticatedUser(oidcUser, existing, normalizedEmail, subject, displayName);
        }

        Optional<User> byEmail = userRepository.findByEmailIgnoreCase(normalizedEmail);
        if (byEmail.isPresent()) {
            User existing = byEmail.get();
            if (!existing.isActive()) {
                throw oauthError("account_disabled", "This account has been suspended by an administrator.");
            }
            // Reject linking if another Google subject already owns this account
            if (existing.getProviderSubject() != null && !existing.getProviderSubject().isBlank()
                && !existing.getProviderSubject().equals(subject)) {
                throw oauthError("account_conflict", "A conflicting Google identity is already linked to this email.");
            }
            // Verified Google email matches an existing local/unlinked account: preserve role & password login
            if (existing.getProviderSubject() == null || existing.getProviderSubject().isBlank()) {
                existing.setProviderSubject(subject);
                if ("LOCAL".equalsIgnoreCase(existing.getAuthProvider())) {
                    existing.setAuthProvider("LOCAL_GOOGLE");
                }
                userRepository.save(existing);
            }
            return authenticatedUser(oidcUser, existing, normalizedEmail, subject, displayName);
        }

        // Brand-new verified Google identity: require explicit Student/Recruiter onboarding before granting portal access
        return new CareerShieldOidcUser(
            oidcUser,
            List.of(new SimpleGrantedAuthority("ROLE_OAUTH_PENDING")),
            normalizedEmail,
            subject,
            displayName,
            true,
            null
        );
    }

    private CareerShieldOidcUser authenticatedUser(
        OidcUser oidcUser,
        User user,
        String normalizedEmail,
        String subject,
        String displayName
    ) {
        return new CareerShieldOidcUser(
            oidcUser,
            List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())),
            normalizedEmail,
            subject,
            user.getFullName() != null && !user.getFullName().isBlank() ? user.getFullName() : displayName,
            false,
            user.getRole()
        );
    }

    private boolean isEmailVerified(OidcUser oidcUser) {
        if (Boolean.TRUE.equals(oidcUser.getEmailVerified())) {
            return true;
        }
        Object claim = oidcUser.getAttributes().get("email_verified");
        return Boolean.TRUE.equals(claim) || "true".equalsIgnoreCase(String.valueOf(claim));
    }

    private String resolveDisplayName(OidcUser oidcUser, String fallbackEmail) {
        String fullName = oidcUser.getFullName();
        if (fullName != null && !fullName.isBlank()) {
            return fullName.trim();
        }
        String given = oidcUser.getGivenName();
        String family = oidcUser.getFamilyName();
        String combined = ((given != null ? given : "") + " " + (family != null ? family : "")).trim();
        return combined.isEmpty() ? fallbackEmail.substring(0, fallbackEmail.indexOf('@')) : combined;
    }

    private OAuth2AuthenticationException oauthError(String code, String message) {
        return new OAuth2AuthenticationException(new OAuth2Error(code, message, null), message);
    }
}
