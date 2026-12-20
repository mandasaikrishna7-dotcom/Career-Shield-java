package com.careershield.security;

import java.io.Serializable;

public record PendingOAuthUser(
    String sub,
    String email,
    String fullName
) implements Serializable {
    public static final String SESSION_ATTR = "CAREERSHIELD_PENDING_OAUTH_USER";
}
