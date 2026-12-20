package com.careershield.security;

import com.careershield.entity.UserRole;
import java.util.Collection;
import java.util.Map;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.OidcUserInfo;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;

public class CareerShieldOidcUser implements OidcUser {

    private final OidcUser delegate;
    private final Collection<? extends GrantedAuthority> authorities;
    private final String normalizedEmail;
    private final String subject;
    private final String displayName;
    private final boolean pendingOnboarding;
    private final UserRole resolvedRole;

    public CareerShieldOidcUser(
        OidcUser delegate,
        Collection<? extends GrantedAuthority> authorities,
        String normalizedEmail,
        String subject,
        String displayName,
        boolean pendingOnboarding,
        UserRole resolvedRole
    ) {
        this.delegate = delegate;
        this.authorities = authorities;
        this.normalizedEmail = normalizedEmail;
        this.subject = subject;
        this.displayName = displayName;
        this.pendingOnboarding = pendingOnboarding;
        this.resolvedRole = resolvedRole;
    }

    @Override
    public Map<String, Object> getClaims() {
        return delegate.getClaims();
    }

    @Override
    public OidcUserInfo getUserInfo() {
        return delegate.getUserInfo();
    }

    @Override
    public OidcIdToken getIdToken() {
        return delegate.getIdToken();
    }

    @Override
    public Map<String, Object> getAttributes() {
        return delegate.getAttributes();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getName() {
        return normalizedEmail;
    }

    public String getNormalizedEmail() {
        return normalizedEmail;
    }

    @Override
    public String getSubject() {
        return subject;
    }

    public String getDisplayName() {
        return displayName;
    }

    public boolean isPendingOnboarding() {
        return pendingOnboarding;
    }

    public UserRole getResolvedRole() {
        return resolvedRole;
    }
}
