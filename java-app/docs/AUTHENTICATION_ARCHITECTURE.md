# Career Shield — Role-Scoped Authentication Architecture

## 1. Overview
Career Shield preserves **simultaneous independent browser sessions** for **Student**, **Recruiter**, and **Admin** accounts across separate tabs without cross-role interference or automatic dashboard switching.

Authentication uses stateless **HS256 JSON Web Tokens (JWT)** stored in **role-scoped HttpOnly cookies** and validated on every request by a custom Spring Security filter backed by database active-user verification.

---

## 2. Role-Scoped Cookies
Each role uses a dedicated cookie name so logging in as one role never overwrites or invalidates another role's session in the same browser:

| Role | Cookie Name | Scope |
| :--- | :--- | :--- |
| `STUDENT` | `cs_session_student` | Student routes & student API requests |
| `RECRUITER` | `cs_session_recruiter` | Recruiter routes & recruiter API requests |
| `ADMIN` | `cs_session_admin` | Admin routes & admin API requests |

### Cookie Attributes
Every session cookie issued at login MUST enforce:
- **`HttpOnly`**: `true` (prevents JavaScript `document.cookie` reads)
- **`SameSite`**: `Lax` (protects against cross-site POST forgery while supporting normal top-level navigation)
- **`Secure`**: `true` on HTTPS (`APP_COOKIE_SECURE=true` in production; configurable `false` on local HTTP `localhost`)
- **`Path`**: `/`
- **`Max-Age`**: `604800` seconds (**7 days**)

---

## 3. HS256 JWT Structure & JDK Cryptography Validation
JWT signing and verification are implemented using standard **JDK cryptography APIs** (`javax.crypto.Mac` with `HmacSHA256`, `java.util.Base64.getUrlEncoder().withoutPadding()`, `java.security.MessageDigest.isEqual(...)` for constant-time signature checks) and Spring Boot-managed **Jackson** for JSON header/payload serialization.

### Required Claims
- `sub` (String): Authenticated `User.id`
- `email` (String): User email at issuance
- `role` (String): Canonical role (`STUDENT`, `RECRUITER`, or `ADMIN`)
- `iat` (long): Issued-at epoch seconds
- `exp` (long): Expiration epoch seconds (`iat + 604800`, 7 days)

### Validation Rules
1. Reject tokens missing the `header.payload.signature` 3-part format or with `"alg" != "HS256"`.
2. Verify HMAC-SHA256 signature using constant-time byte comparison (`MessageDigest.isEqual`).
3. Reject expired (`exp <= now`) or malformed tokens.
4. **Cookie-to-Claim Role Binding:** A token read from `cs_session_student` is valid **only** if `claim.role == STUDENT` (and likewise `RECRUITER` for `cs_session_recruiter`, `ADMIN` for `cs_session_admin`). Mismatched tokens are ignored/rejected immediately.

---

## 4. Database Active-User Verification
Token signatures alone are never trusted for authorization. On every authenticated request:
1. The Spring Security filter loads the `User` entity by `sub` (`userId`) from MySQL via `UserRepository`.
2. Authentication succeeds **only if**:
   - The user record exists,
   - `user.isActive()` is `true`, and
   - `user.getRole()` matches the role bound to both the cookie name and the JWT claim.
3. If the user is deactivated (`isActive = false`), deleted, or has a role mismatch, `SecurityContextHolder` is not populated and the cookie is cleared on response.

---

## 5. Authorization Rules & Shared Endpoints

### Role-Specific Routes
The Spring Security filter resolves the **target role from the request path** before reading cookies:
- `/student/**`, `/api/student/**`, `/api/resumes/**`, `/api/applications/**` (student apply/view), `/api/saved-jobs/**` -> reads **only** `cs_session_student`; requires `ROLE_STUDENT`.
- `/recruiter/**`, `/api/recruiter/**`, `/api/jobs/**` (create/edit/delete/applicants) -> reads **only** `cs_session_recruiter`; requires `ROLE_RECRUITER`.
- `/admin/**`, `/api/admin/**` -> reads **only** `cs_session_admin`; requires `ROLE_ADMIN`.

Unauthorized authenticated requests (e.g., a logged-in Recruiter visiting `/student/dashboard` without `cs_session_student`) receive HTTP `403` / render `/403` without switching their active dashboard or clearing their Recruiter session. Unauthenticated requests to protected UI routes redirect to `/login` (with target role context).

### Safe Handling of Shared Endpoints
Endpoints accessible by multiple roles (such as `/api/auth/me`, `/api/auth/logout`, `/api/notifications/**`, `/api/jobs` public/catalog reads, and `/api/stats`) MUST NEVER guess a role from a global cookie preference without explicit context:
- **`/api/auth/me` & `/api/auth/logout`:** Accept an explicit `role` query parameter (`STUDENT` | `RECRUITER` | `ADMIN`) or role-specific path so each dashboard tab queries and logs out **only its own role cookie**.
- **`/api/notifications/**`:** Must scope queries and mark-read mutations to the explicit `role` context (`?role=...` or `X-CareerShield-Role` header bound to that exact role's cookie), never returning another role's notifications even if two cookies exist in the same browser.
- **`/api/stats`:** Public/aggregate statistics endpoint (no role-private data exposed).

---

## 6. Role-Specific Logout
Logging out from one dashboard tab sends a `POST` request specifying that tab's role:
- Clears **only** the corresponding cookie (`cs_session_student`, `cs_session_recruiter`, or `cs_session_admin`) by setting `Max-Age=0`, `Expires=Thu, 01 Jan 1970 00:00:00 GMT`, `Path=/`, `HttpOnly`, and matching `SameSite=Lax` / `Secure`.
- Leaves the other two role cookies completely intact so simultaneous sessions in other browser tabs stay logged in.

---

## 7. CSRF Protection
Because session cookies are sent automatically by browsers on same-site requests:
- Enable Spring Security CSRF protection using `CookieCsrfTokenRepository.withHttpOnlyFalse()` (readable by same-origin `fetch()` and rendered automatically by Thymeleaf `th:action` forms) **alongside** `SameSite=Lax`.
- Require CSRF tokens on all state-changing `POST`, `PUT`, `PATCH`, and `DELETE` endpoints (including `/api/auth/logout`, `/api/resumes/**`, job management, application status updates, and notification reads).
- Public login/registration endpoints (`POST /api/auth/login`, `POST /api/auth/register`) either receive the CSRF token via the rendered Thymeleaf login/register page or validate `Origin`/`Referer` strictly against the configured application origin.
